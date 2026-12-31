"""Builds the woodcutter's yard, inside Blender: his block, his axe, logs, a woodpile and a bench.

Run headless from the repository root:

    D:/Blender/blender.exe --background --factory-startup \
        --python tools/blender/build_woodyard.py

It writes into public/models/:

- woodyard.glb: `block`, `axe`, `log`, `half`, `pile` and `bench`, one mesh each.
- woodyard-colour.webp and woodyard-relief.webp: bark, end grain, split wood, iron.

Every colour is worked out here, so nothing is downloaded. The block, the pile and the
bench stand on the ground at the origin. The log and its half are held by their
middles. The axe stands on the butt of its handle, its edge towards +Y, the game's +z.
"""
import math
import os
import sys

import bmesh
import bpy
import mathutils
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from bake_model import bake, clean_scene, export_levels, finish, material_tools, to_srgb, write_webp  # noqa: E402

SIZE = (1024, 1024)
# Metres. src/world/people/yard/yardSizes.ts reads the same ones.
BLOCK_RADIUS, BLOCK_HIGH = 0.27, 0.42
LOG_RADIUS, LOG_LONG = 0.085, 0.34
PILE_LONG, PILE_HIGH = 2.3, 0.95
BENCH_LONG, BENCH_DEEP, BENCH_HIGH = 1.15, 0.3, 0.45
AXE_LONG = 0.76

random = np.random.default_rng(1597)


def noise(node, place, scale, detail=4.0, rough=0.6, stretch=(1, 1, 1)):
    at = node("ShaderNodeMapping", {"Vector": place, "Scale": stretch}).outputs[0]
    return node("ShaderNodeTexNoise", {"Vector": at, "Scale": scale, "Detail": detail, "Roughness": rough}).outputs[0]


def ramp(node, value, *stops):
    made = node("ShaderNodeValToRGB", {"Fac": value})
    for index, (at, colour) in enumerate(stops):
        element = made.color_ramp.elements[index] if index < 2 else made.color_ramp.elements.new(at)
        element.position, element.color = at, (*colour, 1)
    return made.outputs["Color"]


def maths(node, kind, one, other=0.0):
    return node("ShaderNodeMath", {0: one, 1: other}, operation=kind).outputs[0]


def bark():
    """Oak bark: deep furrows running up the trunk, grey on the ridges, brown down in them."""
    material, node = material_tools("bark")
    place = node("ShaderNodeTexCoord").outputs["Object"]
    bent = node("ShaderNodeMapping", {"Vector": place, "Scale": (1, 1, 0.22)}).outputs[0]
    furrow = node("ShaderNodeTexVoronoi", {"Vector": bent, "Scale": 46.0, "Randomness": 1.0}, feature="DISTANCE_TO_EDGE").outputs["Distance"]
    rough = noise(node, place, 60, 5, 0.7, (1, 1, 0.4))
    height = maths(node, "ADD", maths(node, "MINIMUM", maths(node, "MULTIPLY", furrow, 4.0), 1.0), maths(node, "MULTIPLY", rough, 0.6))
    colour = ramp(node, maths(node, "MULTIPLY", height, 0.62), (0.18, (0.035, 0.02, 0.012)), (0.55, (0.13, 0.09, 0.06)), (0.95, (0.25, 0.205, 0.155)))
    finish(node, colour, height, 1.0)
    return material


def end_grain():
    """Rings round the heart, a few cracks out from it, grey where the weather got in."""
    material, node = material_tools("end grain")
    place = node("ShaderNodeTexCoord").outputs["Object"]
    axes = node("ShaderNodeSeparateXYZ", {"Vector": place})
    wander = maths(node, "MULTIPLY", noise(node, place, 9, 3, 0.5), 0.05)
    out = node("ShaderNodeVectorMath", {0: node("ShaderNodeCombineXYZ", {"X": axes.outputs["X"], "Y": axes.outputs["Y"]}).outputs[0]}, operation="LENGTH").outputs["Value"]
    rings = maths(node, "SINE", maths(node, "MULTIPLY", maths(node, "ADD", out, wander), 820.0))
    turn = maths(node, "ARCTAN2", axes.outputs["Y"], axes.outputs["X"])
    crack = maths(node, "POWER", maths(node, "ABSOLUTE", maths(node, "SINE", maths(node, "ADD", maths(node, "MULTIPLY", turn, 2.5), maths(node, "MULTIPLY", wander, 60.0)))), 0.12)
    tone = maths(node, "ADD", maths(node, "MULTIPLY", rings, 0.09), noise(node, place, 30, 5, 0.65))
    tone = maths(node, "MULTIPLY", tone, crack)
    finish(node, ramp(node, tone, (0.2, (0.075, 0.042, 0.022)), (0.5, (0.33, 0.215, 0.125)), (0.8, (0.52, 0.385, 0.25))), maths(node, "ADD", tone, crack), 0.5)
    return material


def split(name="split", dark=(0.27, 0.16, 0.085), light=(0.6, 0.44, 0.28)):
    """Wood torn along its grain: long pale fibres."""
    material, node = material_tools(name)
    place = node("ShaderNodeTexCoord").outputs["Object"]
    fibre = noise(node, place, 70, 6, 0.72, (1, 1, 0.045))
    blotch = noise(node, place, 9, 3, 0.5, (1, 1, 0.4))
    tone = maths(node, "ADD", maths(node, "MULTIPLY", fibre, 0.7), maths(node, "MULTIPLY", blotch, 0.3))
    finish(node, ramp(node, tone, (0.32, dark), (0.68, light)), fibre, 0.7)
    return material


def plank():
    """An old board, silver with weather, its grain along the bench."""
    material, node = material_tools("plank")
    place = node("ShaderNodeTexCoord").outputs["Object"]
    grain = noise(node, place, 60, 6, 0.7, (0.05, 1, 1))
    wear = noise(node, place, 6, 4, 0.6)
    tone = maths(node, "ADD", maths(node, "MULTIPLY", grain, 0.65), maths(node, "MULTIPLY", wear, 0.35))
    finish(node, ramp(node, tone, (0.32, (0.075, 0.055, 0.04)), (0.55, (0.2, 0.16, 0.12)), (0.75, (0.33, 0.28, 0.225))), grain, 0.7)
    return material


def iron():
    """A forged head, black from the fire and bright along its edge."""
    material, node = material_tools("iron")
    place = node("ShaderNodeTexCoord").outputs["Object"]
    y = node("ShaderNodeSeparateXYZ", {"Vector": place}).outputs["Y"]
    pits = noise(node, place, 90, 5, 0.7)
    edge = node("ShaderNodeMapRange", {"Value": y, "From Min": 0.1, "From Max": 0.128}).outputs[0]
    tone = maths(node, "ADD", maths(node, "MULTIPLY", pits, 0.45), maths(node, "MULTIPLY", edge, 0.6))
    finish(node, ramp(node, tone, (0.12, (0.03, 0.028, 0.027)), (0.36, (0.1, 0.09, 0.08)), (0.8, (0.45, 0.45, 0.45))), pits, 0.3)
    return material


def link(name, shape, materials):
    mesh = bpy.data.meshes.new(name)
    shape.normal_update()
    shape.to_mesh(mesh)
    shape.free()
    for material in materials:
        mesh.materials.append(material)
    item = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(item)
    return item


def trunk(name, radius, low, high, sides, wobble, looks, wedge=None):
    """A length of trunk: bark round it, end grain on top and bottom. `wedge` keeps only that much of the round."""
    shape = bmesh.new()
    angles = np.linspace(0, wedge or 2 * math.pi, sides + 1)[: None if wedge else sides]
    reach = radius * (1 + wobble * (random.random(len(angles)) - 0.5))
    rings = []
    for z, flare in ((low, 1.04), ((low + high) / 2, 1.0), (high, 0.97)):
        rings.append([shape.verts.new((math.cos(a) * r * flare, math.sin(a) * r * flare, z)) for a, r in zip(angles, reach)])
    hearts = [shape.verts.new((0, 0, z)) for z in (low, (low + high) / 2, high)]
    count = len(angles)
    for level in range(2):
        for i in range(count if not wedge else count - 1):
            j = (i + 1) % count
            shape.faces.new((rings[level][i], rings[level][j], rings[level + 1][j], rings[level + 1][i])).material_index = 0
    for i in range(count if not wedge else count - 1):
        j = (i + 1) % count
        shape.faces.new((hearts[2], rings[2][i], rings[2][j])).material_index = 1
        shape.faces.new((hearts[0], rings[0][j], rings[0][i])).material_index = 1
    if wedge:
        for level in range(2):
            shape.faces.new((hearts[level], rings[level][0], rings[level + 1][0], hearts[level + 1])).material_index = 2
            shape.faces.new((rings[level][-1], hearts[level], hearts[level + 1], rings[level + 1][-1])).material_index = 2
    else:
        bmesh.ops.delete(shape, geom=[hearts[1]], context="VERTS")
    return link(name, shape, looks)


def box(name, low, high, bevel, materials):
    shape = bmesh.new()
    bmesh.ops.create_cube(shape, size=1)
    low, high = np.array(low), np.array(high)
    for point in shape.verts:
        point.co = tuple((low + high) / 2 + np.array(point.co) * (high - low))
    bmesh.ops.bevel(shape, geom=shape.edges[:], offset=bevel, segments=1, affect="EDGES")
    return link(name, shape, materials)


def axe(ash, forged):
    """An ash handle with a swell at its butt, and a bearded iron head."""
    shape = bmesh.new()
    rings = []
    for z, wide, deep, back in ((0, 0.016, 0.024, -0.006), (0.03, 0.0165, 0.0255, -0.004), (0.09, 0.0135, 0.0185, 0), (0.4, 0.013, 0.0185, 0.006), (0.66, 0.013, 0.02, 0.0), (AXE_LONG + 0.045, 0.012, 0.019, 0)):
        rings.append([shape.verts.new((math.cos(a) * wide, math.sin(a) * deep + back, z)) for a in np.linspace(0, 2 * math.pi, 9)[:8]])
    for one, other in zip(rings, rings[1:]):
        for i in range(8):
            shape.faces.new((one[i], one[(i + 1) % 8], other[(i + 1) % 8], other[i]))
    shape.faces.new(rings[-1])
    shape.faces.new(rings[0][::-1])
    handle = link("handle", shape, [ash])

    shape = bmesh.new()
    # Cuts across the head from its poll to its edge: (y, half thickness, lowest, highest).
    cuts = [(-0.045, 0.017, -0.03, 0.03), (-0.02, 0.02, -0.032, 0.032), (0.022, 0.0195, -0.031, 0.031), (0.06, 0.0115, -0.034, 0.033), (0.1, 0.006, -0.056, 0.04), (0.13, 0.0008, -0.078, 0.046)]
    rings = [[shape.verts.new((x, y, AXE_LONG + z)) for x, z in ((-half, low), (half, low), (half, high), (-half, high))] for y, half, low, high in cuts]
    for one, other in zip(rings, rings[1:]):
        for i in range(4):
            shape.faces.new((one[i], other[i], other[(i + 1) % 4], one[(i + 1) % 4]))
    shape.faces.new(rings[0])
    shape.faces.new(rings[-1][::-1])
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces[:])
    return join("axe", [handle, link("head", shape, [forged])])


def join(name, items):
    bpy.ops.object.select_all(action="DESELECT")
    for item in items:
        item.select_set(True)
    bpy.context.view_layer.objects.active = items[0]
    bpy.ops.object.join()
    items[0].name = items[0].data.name = name
    return items[0]


def bench(board, looks):
    top = box("top", (-BENCH_LONG / 2, -BENCH_DEEP / 2, BENCH_HIGH - 0.055), (BENCH_LONG / 2, BENCH_DEEP / 2, BENCH_HIGH), 0.012, [board])
    legs = [box("leg", (x - 0.03, -BENCH_DEEP / 2 + 0.03, 0), (x + 0.03, BENCH_DEEP / 2 - 0.03, BENCH_HIGH - 0.05), 0.008, [board]) for x in (-0.4, 0.4)]
    rail = box("rail", (-0.4, -0.02, 0.17), (0.4, 0.02, 0.24), 0.006, [board])
    return join("bench", [top, *legs, rail])


def laid_out(items):
    """All of them on one picture."""
    bpy.ops.object.select_all(action="DESELECT")
    for item in items:
        item.select_set(True)
    bpy.context.view_layer.objects.active = items[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.006)
    bpy.ops.object.mode_set(mode="OBJECT")


def woodpile(log, pieces):
    """Logs and split pieces laid in rows, their ends to the front, between two posts driven into the ground."""
    laid = []
    row, z = 0, LOG_RADIUS * 0.8
    while z < PILE_HIGH:
        x = -PILE_LONG / 2 + 0.09 + (row % 2) * 0.07
        while x < PILE_LONG / 2 - 0.09:
            source = log if random.random() < 0.3 else pieces[random.integers(len(pieces))]
            size = random.uniform(0.82, 1.08)
            copy = source.data.copy()
            turn = mathutils.Matrix.Rotation(random.uniform(0, 2 * math.pi), 4, "Z")
            lie = mathutils.Matrix.Rotation(math.pi / 2 * (1 if random.random() < 0.5 else -1), 4, "X")
            at = mathutils.Matrix.Translation((x, random.uniform(-0.03, 0.03), z + random.uniform(-0.012, 0.012)))
            copy.transform(at @ lie @ turn @ mathutils.Matrix.Diagonal((size, size, 1.12, 1)))
            item = bpy.data.objects.new("laid", copy)
            bpy.context.scene.collection.objects.link(item)
            laid.append(item)
            x += 0.142 * size
        z += 0.122
        row += 1
    for side in (-1, 1):
        copy = log.data.copy()
        copy.transform(mathutils.Matrix.Translation((side * (PILE_LONG / 2 + 0.02), 0.06, 0.52)) @ mathutils.Matrix.Diagonal((0.5, 0.5, 3.3, 1)))
        item = bpy.data.objects.new("post", copy)
        bpy.context.scene.collection.objects.link(item)
        laid.append(item)
    return join("pile", laid)


def main():
    out = os.path.join(os.getcwd(), "public", "models")
    clean_scene()
    skin, ends, torn = bark(), end_grain(), split()
    looks = [skin, ends, torn]
    block = trunk("block", BLOCK_RADIUS, 0, BLOCK_HIGH, 18, 0.12, looks)
    log = trunk("log", LOG_RADIUS, -LOG_LONG / 2, LOG_LONG / 2, 10, 0.12, looks)
    half = trunk("half", LOG_RADIUS, -LOG_LONG / 2, LOG_LONG / 2, 6, 0.12, looks, math.pi)
    quarter = trunk("quarter", LOG_RADIUS * 1.25, -LOG_LONG / 2, LOG_LONG / 2, 4, 0.12, looks, math.pi / 2)
    tool = axe(split("ash", (0.23, 0.145, 0.08), (0.42, 0.29, 0.17)), iron())
    seat = bench(plank(), looks)
    shapes = [block, log, half, quarter, tool, seat]
    laid_out(shapes)
    colour = np.zeros((SIZE[1], SIZE[0], 3), np.float32)
    shade, relief = np.zeros_like(colour), np.zeros_like(colour)
    for item in shapes:
        for other in shapes:
            other.hide_render = True
        shell = item.copy()
        shell.data = item.data.copy()
        bpy.context.scene.collection.objects.link(shell)
        item.hide_render = shell.hide_render = False
        for target, kind, samples in ((colour, "DIFFUSE", 12), (shade, "AO", 32), (relief, "NORMAL", 8)):
            baked = bake([item], shell, SIZE, kind, samples, 0.004)
            seen = baked.max(axis=2) > 1e-4
            target[seen & (target.max(axis=2) <= 1e-4)] = baked[seen & (target.max(axis=2) <= 1e-4)]
        bpy.data.objects.remove(shell)
    relief[relief.max(axis=2) <= 1e-4] = (0.5, 0.5, 1)
    shade[shade.max(axis=2) <= 1e-4] = 1
    write_webp(to_srgb(colour * (0.3 + 0.7 * shade)).astype(np.float32), os.path.join(out, "woodyard-colour.webp"), 82)
    for _ in range(2):
        relief = (relief * 4 + sum(np.roll(relief, step, axis) for step in (1, -1) for axis in (0, 1))) / 8
    write_webp(relief, os.path.join(out, "woodyard-relief.webp"), 84)
    pile = woodpile(log, [half, quarter])
    for item in (block, log, half, quarter, tool, seat, pile):
        item.data.shade_smooth()
        item.data.set_sharp_from_angle(angle=math.radians(42))
    export_levels([block, log, half, tool, seat, pile], os.path.join(out, "woodyard.glb"))


main()
