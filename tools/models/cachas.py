"""
Cachas para pistola 1911 para la vitrina.

Base: paneles del modelo "1911 Pistol" de Hxnterr (@Hxnterr) — Sketchfab,
licencia CC BY 4.0 — https://sketchfab.com/3d-models/1911-pistol-c8ab67a3cde34a9a92d57f3aea555e48
Los paneles se han extraído a assets/models/source/cachas-1911-panels.glb y se
adaptan aquí: limpieza, orientación, oro, medallón oval y cabeza de caballo.

Uso:
    & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" `
      --background --factory-startup --python tools\\models\\cachas.py

Salidas:
    assets/models/cachas.glb
    assets/models/blender/cachas.blend
    assets/models/cachas-preview.jpg
"""

import math
import os

import bmesh
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SOURCE = os.path.join(ROOT, "assets", "models", "source", "cachas-1911-panels.glb")
GLB_PATH = os.path.join(ROOT, "assets", "models", "cachas.glb")
BLEND_PATH = os.path.join(ROOT, "assets", "models", "blender", "cachas.blend")
PREVIEW_PATH = os.path.join(ROOT, "assets", "models", "cachas-preview.jpg")

# Perfil de cabeza de caballo mirando a la izquierda (x, z) normalizado 0..1.
HORSE_HEAD = [
    (0.02, 0.66), (0.00, 0.60), (0.03, 0.52), (0.10, 0.47),
    (0.20, 0.44), (0.32, 0.42), (0.45, 0.40), (0.56, 0.36),
    (0.66, 0.26), (0.76, 0.12), (0.88, 0.02), (1.00, 0.02),
    (0.99, 0.30), (0.93, 0.55), (0.86, 0.72), (0.88, 0.96),
    (0.78, 0.76), (0.70, 0.93), (0.66, 0.72), (0.56, 0.74),
    (0.44, 0.75), (0.32, 0.75), (0.20, 0.72), (0.10, 0.69),
]
HORSE_EYE = (0.62, 0.62)
HORSE_NOSTRIL = (0.09, 0.58)


# ----------------------------------------------------------------------------
# Utilidades
# ----------------------------------------------------------------------------
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.objects, bpy.data.curves):
        for item in list(block):
            block.remove(item)


def make_material(name, color, metallic, roughness, coat=0.0):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    bsdf = material.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    for key in ("Coat Weight", "Clearcoat"):
        if key in bsdf.inputs and coat:
            bsdf.inputs[key].default_value = coat
    material.diffuse_color = (*color, 1.0)
    return material


def apply_material(obj, material):
    obj.data.materials.clear()
    obj.data.materials.append(material)


def bevel(obj, width, segments=3, angle=32.0):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(angle)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def extrude_profile(name, points, depth, axis="Y", bevel_width=0.0):
    """Crea una pieza extruida a partir de un perfil 2D.

    axis="Y": puntos en (x, z), extruido hacia -Y.
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    if axis == "Y":
        verts = [bm.verts.new((x, 0.0, z)) for x, z in points]
        direction = Vector((0.0, -depth, 0.0))
    else:
        verts = [bm.verts.new((x, y, 0.0)) for x, y in points]
        direction = Vector((0.0, 0.0, depth))
    face = bm.faces.new(verts)
    result = bmesh.ops.extrude_face_region(bm, geom=[face])
    lifted = [g for g in result["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=direction, verts=lifted)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    if bevel_width:
        bevel(obj, bevel_width, 2)
    return obj


def join(objects, name):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    joined = bpy.context.object
    joined.name = name
    return joined


def world_bounds(objects):
    points = [obj.matrix_world @ Vector(corner) for obj in objects for corner in obj.bound_box]
    minimum = Vector((min(p.x for p in points), min(p.y for p in points), min(p.z for p in points)))
    maximum = Vector((max(p.x for p in points), max(p.y for p in points), max(p.z for p in points)))
    return minimum, maximum


# ----------------------------------------------------------------------------
# Paneles
# ----------------------------------------------------------------------------
def import_panels():
    bpy.ops.import_scene.gltf(filepath=SOURCE)
    panels = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if len(panels) < 2:
        raise SystemExit("El GLB fuente debe contener dos paneles.")

    for panel in panels:
        bpy.context.view_layer.objects.active = panel
        bpy.ops.object.select_all(action="DESELECT")
        panel.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")

        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.remove_doubles(threshold=0.0002)
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode="OBJECT")

    bpy.context.view_layer.update()
    xs = [panel.matrix_world.translation.x for panel in panels]
    middle = (min(xs) + max(xs)) / 2

    for panel in panels:
        # El panel izquierdo mira hacia -X y el derecho hacia +X:
        # giramos cada uno 90° para que su cara exterior mire a la cámara (-Y).
        sign = 1 if panel.matrix_world.translation.x >= middle else -1
        orient_forward(panel, math.radians(-90 * sign))

    panels.sort(key=lambda obj: obj.matrix_world.translation.x)
    return panels


def orient_forward(panel, angle_z):
    panel.rotation_mode = "XYZ"
    panel.rotation_euler = (0.0, 0.0, angle_z)
    bpy.context.view_layer.objects.active = panel
    bpy.ops.object.select_all(action="DESELECT")
    panel.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.context.view_layer.update()


def fit_profile(points, center_x, center_z, width, height):
    xs = [p[0] for p in points]
    zs = [p[1] for p in points]
    min_x, max_x, min_z, max_z = min(xs), max(xs), min(zs), max(zs)
    scale = min(width / (max_x - min_x), height / (max_z - min_z))
    mid_x = (min_x + max_x) / 2
    mid_z = (min_z + max_z) / 2
    mapped = [(center_x + (x - mid_x) * scale, center_z + (z - mid_z) * scale) for x, z in points]
    return mapped, scale, mid_x, mid_z


def add_medallion(panel, gold, gold_polished, onyx):
    minimum, maximum = world_bounds([panel])
    center = (minimum + maximum) / 2
    face_y = minimum.y

    # Óvalo negro (disco elíptico).
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=72, radius=1.0, depth=0.004, location=(center.x, face_y - 0.0022, center.z),
        rotation=(math.pi / 2, 0, 0),
    )
    oval = bpy.context.object
    oval.name = "Medallon_negro"
    oval.scale = (0.0205, 0.0250, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    apply_material(oval, onyx)
    bevel(oval, 0.0011, 2, angle=60.0)

    # Aro de oro alrededor del óvalo.
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.0205, minor_radius=0.0015, major_segments=80, minor_segments=14,
        location=(center.x, face_y - 0.0020, center.z), rotation=(math.pi / 2, 0, 0),
    )
    ring = bpy.context.object
    ring.name = "Aro_medallon"
    ring.scale = (1.0, 1.22, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    apply_material(ring, gold_polished)
    bpy.ops.object.shade_smooth()

    # Cabeza de caballo en relieve.
    points, scale, mid_x, mid_z = fit_profile(HORSE_HEAD, center.x, center.z, 0.030, 0.030)
    horse = extrude_profile("Cabeza_caballo", points, 0.0042, axis="Y", bevel_width=0.0011)
    horse.location = (0.0, face_y - 0.0032, 0.0)
    apply_material(horse, gold)

    details = [oval, ring, horse]

    # Ojo y ollar.
    for label, (px, pz), radius in (
        ("Ojo", HORSE_EYE, 0.0016),
        ("Ollar", HORSE_NOSTRIL, 0.0011),
    ):
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=20, ring_count=10, radius=radius,
            location=(
                center.x + (px - mid_x) * scale,
                horse.location.y - 0.0042,
                center.z + (pz - mid_z) * scale,
            ),
        )
        dot = bpy.context.object
        dot.name = label
        dot.scale.y = 0.45
        apply_material(dot, onyx)
        bpy.ops.object.shade_smooth()
        details.append(dot)

    return details


# ----------------------------------------------------------------------------
# Modelo
# ----------------------------------------------------------------------------
def build():
    reset_scene()
    if not os.path.exists(SOURCE):
        raise SystemExit(f"Falta la fuente: {SOURCE}")

    gold = make_material("Oro", (0.620, 0.395, 0.115), 1.0, 0.30, coat=0.08)
    gold_polished = make_material("Oro pulido", (0.800, 0.590, 0.230), 1.0, 0.16)
    onyx = make_material("Ónix", (0.016, 0.016, 0.020), 0.10, 0.32, coat=0.35)

    panels = import_panels()
    finished = []
    for panel in panels:
        parts = [panel]
        parts += add_medallion(panel, gold, gold_polished, onyx)
        apply_material(panel, gold)
        finished.append(join(parts, "Cacha"))

    left, right = finished
    left.name = "Cacha_izquierda"
    right.name = "Cacha_derecha"

    for panel, sign in ((left, -1), (right, 1)):
        panel.rotation_euler = (
            math.radians(-4),
            math.radians(12 * sign),
            0.0,
        )
        panel.location.x = sign * 0.048

    minimum, maximum = world_bounds([left, right])
    center = (minimum + maximum) / 2
    for panel in (left, right):
        panel.location -= Vector((center.x, center.y, minimum.z))

    bpy.context.view_layer.update()
    return left, right


# ----------------------------------------------------------------------------
# Exportación
# ----------------------------------------------------------------------------
def export_glb(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    os.makedirs(os.path.dirname(GLB_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=GLB_PATH,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    print("GLB_OK", GLB_PATH, os.path.getsize(GLB_PATH))


def setup_studio(objects):
    scene = bpy.context.scene
    world = bpy.data.worlds.new("Estudio")
    world.use_nodes = True
    background = world.node_tree.nodes["Background"]
    background.inputs[0].default_value = (0.075, 0.070, 0.065, 1.0)
    background.inputs[1].default_value = 1.2
    scene.world = world

    def area(name, location, energy, size, color):
        data = bpy.data.lights.new(name, "AREA")
        data.energy = energy
        data.size = size
        data.color = color
        light = bpy.data.objects.new(name, data)
        light.location = location
        bpy.context.collection.objects.link(light)
        light.rotation_euler = (Vector((0, 0, 0.02)) - Vector(location)).to_track_quat("-Z", "Y").to_euler()

    area("Key", (0.55, -0.65, 0.75), 120.0, 0.7, (1.0, 0.94, 0.84))
    area("Rim", (-0.75, 0.35, 0.55), 95.0, 0.5, (0.72, 0.82, 1.0))
    area("Fill", (0.05, 0.8, 0.4), 45.0, 0.8, (1.0, 0.9, 0.8))

    minimum, maximum = world_bounds(objects)
    center = (minimum + maximum) / 2
    size = maximum - minimum

    camera_data = bpy.data.cameras.new("Camara")
    camera_data.lens = 85
    camera = bpy.data.objects.new("Camara", camera_data)
    direction = Vector((0.06, -1.0, 0.12)).normalized()
    distance = max(size.x, size.y, size.z) * 1.10 * camera_data.lens / camera_data.sensor_width
    camera.location = center + direction * distance
    camera.rotation_euler = (center - camera.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(camera)
    scene.camera = camera

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1000
    scene.render.resolution_y = 1000
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 88
    scene.view_settings.view_transform = "Standard"


def main():
    left, right = build()
    export_glb([left, right])
    setup_studio([left, right])
    os.makedirs(os.path.dirname(PREVIEW_PATH), exist_ok=True)
    bpy.context.scene.render.filepath = PREVIEW_PATH
    bpy.ops.render.render(write_still=True)
    print("PREVIEW_OK", PREVIEW_PATH)
    os.makedirs(os.path.dirname(BLEND_PATH), exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    print("BLEND_OK", BLEND_PATH)


if __name__ == "__main__":
    main()
