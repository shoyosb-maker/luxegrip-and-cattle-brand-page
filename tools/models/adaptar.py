"""
Adapta un modelo descargado (GLB/GLTF/OBJ/FBX) para la vitrina.

Uso:
    & "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" `
      --background --factory-startup --python tools\\models\\adaptar.py -- `
      --input "C:\\ruta\\modelo.glb" --name cachas --triangles 60000 --gold

Opciones:
    --input       archivo de origen (.glb, .gltf, .obj, .fbx)
    --name        nombre de salida (assets/models/<name>.glb)
    --triangles   límite de triángulos con decimado (0 = sin límite)
    --gold        sustituye todos los materiales por oro PBR de la vitrina
    --no-join     conserva la jerarquía original en vez de unir las mallas
"""

import argparse
import math
import os
import sys

import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
parser = argparse.ArgumentParser()
parser.add_argument("--input", required=True)
parser.add_argument("--name", required=True)
parser.add_argument("--triangles", type=int, default=0)
parser.add_argument("--gold", action="store_true")
parser.add_argument("--no-join", action="store_true")
args = parser.parse_args(argv)

GLB_PATH = os.path.join(ROOT, "assets", "models", f"{args.name}.glb")
BLEND_PATH = os.path.join(ROOT, "assets", "models", "blender", f"{args.name}.blend")
PREVIEW_PATH = os.path.join(ROOT, "assets", "models", f"{args.name}-preview.jpg")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_model(path):
    ext = os.path.splitext(path)[1].lower()
    if ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=path)
    elif ext == ".obj":
        bpy.ops.wm.obj_import(filepath=path)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=path)
    else:
        raise SystemExit(f"Formato no soportado: {ext}")


def mesh_objects():
    return [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]


def triangle_count(obj):
    mesh = obj.data
    mesh.calc_loop_triangles()
    return len(mesh.loop_triangles)


def gold_material():
    material = bpy.data.materials.get("Oro vitrina")
    if material:
        return material
    material = bpy.data.materials.new("Oro vitrina")
    material.use_nodes = True
    bsdf = material.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.855, 0.655, 0.345, 1.0)
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Roughness"].default_value = 0.24
    for key in ("Coat Weight", "Clearcoat"):
        if key in bsdf.inputs:
            bsdf.inputs[key].default_value = 0.35
    return material


def prepare(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    if not args.no_join and len(objects) > 1:
        bpy.ops.object.join()
        objects = [bpy.context.object]

    if args.triangles:
        total = sum(triangle_count(obj) for obj in objects)
        if total > args.triangles:
            ratio = args.triangles / total
            for obj in objects:
                mod = obj.modifiers.new("Decimate", "DECIMATE")
                mod.ratio = max(0.02, min(1.0, ratio))
                bpy.context.view_layer.objects.active = obj
                bpy.ops.object.modifier_apply(modifier=mod.name)
            print(f"DECIMADO {total} -> {sum(triangle_count(o) for o in objects)}")

    if args.gold:
        material = gold_material()
        for obj in objects:
            obj.data.materials.clear()
            obj.data.materials.append(material)

    # Centrar en X/Y, apoyar en Z=0 y escalar a 1.4 u de dimensión máxima.
    bounds = [obj.matrix_world @ Vector(corner) for obj in objects for corner in obj.bound_box]
    min_corner = Vector((min(v.x for v in bounds), min(v.y for v in bounds), min(v.z for v in bounds)))
    max_corner = Vector((max(v.x for v in bounds), max(v.y for v in bounds), max(v.z for v in bounds)))
    size = max_corner - min_corner
    scale = 1.4 / max(size.x, size.y, size.z, 1e-6)
    center = (min_corner + max_corner) / 2

    for obj in objects:
        obj.location = (obj.location - Vector((center.x, center.y, min_corner.z))) * scale
        obj.scale = obj.scale * scale

    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return objects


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


def setup_studio():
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
        direction = Vector((0, 0, 0.02)) - Vector(location)
        light.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    area("Key", (0.55, -0.65, 0.75), 150.0, 0.6, (1.0, 0.94, 0.84))
    area("Rim", (-0.75, 0.35, 0.55), 95.0, 0.5, (0.72, 0.82, 1.0))
    area("Fill", (0.05, 0.8, 0.4), 45.0, 0.8, (1.0, 0.9, 0.8))

    camera_data = bpy.data.cameras.new("Camara")
    camera_data.lens = 85
    camera = bpy.data.objects.new("Camara", camera_data)
    camera.location = (0.03, -2.1, 0.55)
    target = Vector((0.0, 0.0, 0.45))
    camera.rotation_euler = (target - Vector(camera.location)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(camera)
    scene.camera = camera

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 40
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1000
    scene.render.resolution_y = 1000
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 88
    scene.view_settings.view_transform = "Standard"


def main():
    source = os.path.abspath(args.input)
    if not os.path.exists(source):
        raise SystemExit(f"No existe: {source}")

    reset_scene()
    import_model(source)
    objects = mesh_objects()
    if not objects:
        raise SystemExit("El archivo no contiene mallas.")
    print(f"IMPORTADO mallas={len(objects)} triangulos={sum(triangle_count(o) for o in objects)}")

    objects = prepare(objects)
    print(f"FINAL mallas={len(objects)} triangulos={sum(triangle_count(o) for o in objects)}")
    export_glb(objects)

    setup_studio()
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
