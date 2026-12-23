"""Bake 3D models into looping isometric PNG spritesheets (headless Blender).

Every .glb / .gltf / .blend in art/models/ becomes
public/assets/sprites/baked/<name>.png plus <name>.json.

    python scripts/bpy/bake_spritesheet.py            # needs `pip install bpy`
    blender -b -P scripts/bpy/bake_spritesheet.py -- --frames 12

A model with animation is sampled across it; a still model gets a gentle sway.
"""
import argparse
import json
import math
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
EXTENSIONS = {".glb", ".gltf", ".blend"}


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    if "blender" in Path(sys.argv[0]).name and "--" not in sys.argv:
        argv = []
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models", type=Path, default=ROOT / "art" / "models")
    parser.add_argument("--out", type=Path, default=ROOT / "public" / "assets" / "sprites" / "baked")
    parser.add_argument("--frames", type=int, default=12, choices=range(8, 17), metavar="8-16")
    parser.add_argument("--size", type=int, default=512, help="longest side of a frame, in pixels")
    parser.add_argument("--fps", type=int, default=12)
    parser.add_argument("--samples", type=int, default=24)
    return parser.parse_args(argv)


def load_model(path):
    """Open the model and return (start, end) of its animation, or None."""
    if path.suffix == ".blend":
        bpy.ops.wm.open_mainfile(filepath=str(path))
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(path))
    if not bpy.data.actions:
        return None
    ranges = [action.frame_range for action in bpy.data.actions]
    return min(r[0] for r in ranges), max(r[1] for r in ranges)


def pose(scene, roots, index, count, span):
    if span:
        frame = span[0] + (span[1] - span[0]) * index / count
        scene.frame_set(int(frame), subframe=frame - int(frame))
    else:
        angle = math.radians(1.5) * math.sin(2 * math.pi * index / count)
        for obj, rest in roots:
            obj.rotation_mode = "XYZ"
            obj.rotation_euler = (rest.x, rest.y + angle, rest.z)
    bpy.context.view_layer.update()


def bounds(meshes):
    return [obj.matrix_world @ Vector(corner) for obj in meshes for corner in obj.bound_box]


def setup_scene(args, points):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = args.samples
    scene.render.film_transparent = True
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"

    # Isometric camera: 45 degrees around, 30 degrees down, fitted to the model.
    rotation = (math.radians(60), 0.0, math.radians(45))
    camera_data = bpy.data.cameras.new("iso")
    camera_data.type = "ORTHO"
    camera = bpy.data.objects.new("iso", camera_data)
    camera.rotation_euler = rotation
    scene.collection.objects.link(camera)
    scene.camera = camera

    to_camera = camera.rotation_euler.to_matrix()
    local = [to_camera.inverted() @ p for p in points]
    low = Vector([min(p[i] for p in local) for i in range(3)])
    high = Vector([max(p[i] for p in local) for i in range(3)])
    # Crop each frame to the model, so there is no dead space around it.
    width, height = (high.x - low.x) * 1.04, (high.y - low.y) * 1.04
    longest = max(width, height)
    scene.render.resolution_x = max(2, round(args.size * width / longest))
    scene.render.resolution_y = max(2, round(args.size * height / longest))
    camera_data.ortho_scale = longest
    camera_data.clip_end = (high.z - low.z) * 4 + 100
    centre = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, high.z + (high.z - low.z) + 10))
    camera.location = to_camera @ centre

    # Warm kerosene key light, Prussian blue shadows.
    sun = bpy.data.lights.new("key", "SUN")
    sun.energy = 3.0
    sun.color = (1.0, 0.82, 0.6)
    key = bpy.data.objects.new("key", sun)
    key.rotation_euler = (math.radians(45), 0.0, math.radians(-10))
    scene.collection.objects.link(key)
    world = bpy.data.worlds.new("shade")
    world.use_nodes = True
    background = world.node_tree.nodes["Background"]
    background.inputs["Color"].default_value = (0.011, 0.021, 0.04, 1.0)
    background.inputs["Strength"].default_value = 8.0
    scene.world = world

    # Where the middle of the model's base lands in the frame: its feet on the lot.
    base = Vector((
        (min(p.x for p in points) + max(p.x for p in points)) / 2,
        (min(p.y for p in points) + max(p.y for p in points)) / 2,
        min(p.z for p in points),
    ))
    projected = to_camera.inverted() @ base
    return [round(0.5 + (projected.x - centre.x) / width, 4),
            round(0.5 - (projected.y - centre.y) / height, 4)]


def read_pixels(path):
    image = bpy.data.images.load(str(path))
    width, height = image.size
    pixels = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(height, width, 4)


def write_sheet(path, frames, columns):
    high, wide = frames[0].shape[:2]
    rows = math.ceil(len(frames) / columns)
    sheet = np.zeros((rows * high, columns * wide, 4), dtype=np.float32)
    for i, frame in enumerate(frames):
        row, column = divmod(i, columns)
        bottom = (rows - 1 - row) * high  # Blender images start at the bottom.
        sheet[bottom:bottom + high, column * wide:(column + 1) * wide] = frame
    image = bpy.data.images.new("sheet", columns * wide, rows * high, alpha=True)
    image.pixels.foreach_set(sheet.ravel())
    image.filepath_raw = str(path)
    image.file_format = "PNG"
    image.save()


def bake(model, args):
    span = load_model(model)
    scene = bpy.context.scene
    for obj in [o for o in scene.objects if o.type in {"CAMERA", "LIGHT"}]:
        bpy.data.objects.remove(obj)
    meshes = [o for o in scene.objects if o.type == "MESH" and not o.hide_render]
    if not meshes:
        raise SystemExit(f"{model.name}: no visible meshes")
    roots = [(o, o.rotation_euler.copy()) for o in scene.objects if o.parent is None]

    points = []
    for i in range(args.frames):
        pose(scene, roots, i, args.frames, span)
        points.extend(bounds(meshes))
    anchor = setup_scene(args, points)

    frames = []
    with tempfile.TemporaryDirectory() as folder:
        for i in range(args.frames):
            pose(scene, roots, i, args.frames, span)
            scene.render.filepath = str(Path(folder) / f"{i:02d}.png")
            bpy.ops.render.render(write_still=True)
            frames.append(read_pixels(scene.render.filepath))

    columns = 4
    args.out.mkdir(parents=True, exist_ok=True)
    write_sheet(args.out / f"{model.stem}.png", frames, columns)
    height, width = frames[0].shape[:2]
    sidecar = {"frameWidth": width, "frameHeight": height, "frames": args.frames,
               "columns": columns, "fps": args.fps, "anchor": anchor}
    (args.out / f"{model.stem}.json").write_text(json.dumps(sidecar, indent=2) + "\n")
    print(f"Baked {model.name}: {args.frames} frames")


def main():
    args = parse_args()
    models = sorted(p for p in args.models.glob("*") if p.suffix.lower() in EXTENSIONS)
    if not models:
        print(f"No models in {args.models}; nothing to bake.")
    for model in models:
        bake(model.resolve(), args)


if __name__ == "__main__":
    main()
