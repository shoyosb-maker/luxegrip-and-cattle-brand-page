"""
Inspecciona un modelo 3D: lista mallas, materiales y triángulos, y renderiza un preview.

Uso:
    & "C:\\...\\blender.exe" --background --factory-startup --python tools\\models\\inspect.py -- --input "C:\\modelo.glb" --out "C:\\preview.jpg"
"""

import argparse
import os
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
parser = argparse.ArgumentParser()
parser.add_argument("--input", required=True)
parser.add_argument("--out", required=True)
args = parser.parse_args(argv)

bpy.ops.wm.read_factory_settings(use_empty=True)

ext = os.path.splitext(args.input)[1].lower()
if ext in (".glb", ".gltf"):
    bpy.ops.import_scene.gltf(filepath=args.input)
elif ext == ".obj":
    bpy.ops.wm.obj_import(filepath=args.input)
elif ext == ".fbx":
    bpy.ops.import_scene.fbx(filepath=args.input)
else:
    raise SystemExit(f"Formato no soportado: {ext}")

meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
total = 0
for obj in meshes:
    obj.data.calc_loop_triangles()
    tris = len(obj.data.loop_triangles)
    total += tris
    dims = obj.dimensions
    materials = ", ".join(slot.material.name if slot.material else "-" for slot in obj.material_slots) or "-"
    print(f"OBJ {obj.name} | tris={tris} | dims={dims.x:.3f}x{dims.y:.3f}x{dims.z:.3f} | mats={materials}")
print(f"TOTAL tris={total} mallas={len(meshes)}")

if meshes:
    bounds = [obj.matrix_world @ Vector(corner) for obj in meshes for corner in obj.bound_box]
    min_c = Vector((min(v.x for v in bounds), min(v.y for v in bounds), min(v.z for v in bounds)))
    max_c = Vector((max(v.x for v in bounds), max(v.y for v in bounds), max(v.z for v in bounds)))
    center = (min_c + max_c) / 2
    size = max_c - min_c
    radius = max(size.x, size.y, size.z) / 2 or 0.5

    world = bpy.data.worlds.new("W")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.08, 0.075, 0.07, 1)
    bg.inputs[1].default_value = 1.2
    bpy.context.scene.world = world

    def area(name, loc, energy, size_l, color):
        data = bpy.data.lights.new(name, "AREA")
        data.energy = energy
        data.size = size_l
        data.color = color
        light = bpy.data.objects.new(name, data)
        light.location = loc
        bpy.context.collection.objects.link(light)
        light.rotation_euler = (center - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    d = radius * 4
    area("Key", (d, -d, d * 1.4), 400 * d, d * 1.2, (1.0, 0.94, 0.85))
    area("Rim", (-d, d * 0.6, d), 220 * d, d, (0.75, 0.84, 1.0))

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 70
    cam = bpy.data.objects.new("Cam", cam_data)
    dist = radius * 3.4
    cam.location = (center.x + dist * 0.55, center.y - dist, center.z + radius * 0.9)
    cam.rotation_euler = (center - Vector(cam.location)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 800
    scene.render.resolution_y = 800
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 85
    scene.view_settings.view_transform = "Standard"
    scene.render.filepath = args.out
    bpy.ops.render.render(write_still=True)
    print("PREVIEW_OK", args.out)
