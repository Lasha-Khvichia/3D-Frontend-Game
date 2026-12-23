"""Builds the bed in the player's cottage, inside Blender.

Run headless from the repository root:

    D:/Blender/blender.exe --background --factory-startup \
        --python tools/blender/build_bed.py

An oak frame, a straw mattress in linen, a pillow and a woollen blanket. It
writes into public/models/:

- bed.glb: one detail level, `near`, geometry only. There is one bed in the
  world and it stands indoors, so it is never seen from far enough for more.
- bed-colour.webp: its colour, with the shade in its corners.

Every colour is worked out here, so nothing is downloaded. The head is at -Y,
which is the game's south, and the middle of the bed's floor is the origin.
"""
import math
import os
import sys

import bmesh
import bpy
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from bake_model import bake, clean_scene, export_levels, finish, material_tools, to_srgb, write_webp  # noqa: E402

SIZE = (1024, 1024)
# Metres. The game's block and its place read the outside size, in bedPlace.ts.
WIDE, LONG = 1.06, 2.04
POST = 0.08
RAIL = 0.035
SIDE, END = WIDE / 2 - POST / 2 - 0.005, LONG / 2 - POST / 2
# Where the blanket starts, how much of it is turned back, and where it ends.
TURNED, FOLD, TUCKED = -0.4, 0.17, 0.925

random = np.random.default_rng(1402)


def item(name, mesh, material):
    mesh.materials.append(material)
    made = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(made)
    return made


def board(name, low, high, bevel, spans, material):
    """A plank between two corners, its edges taken off."""
    shape = bmesh.new()
    bmesh.ops.create_cube(shape, size=1)
    low, high = np.array(low), np.array(high)
    for point in shape.verts:
        point.co = tuple((low + high) / 2 + np.array(point.co) * (high - low))
    bmesh.ops.bevel(shape, geom=shape.edges[:], offset=bevel, segments=spans, profile=0.5, affect="EDGES")
    mesh = bpy.data.meshes.new(name)
    shape.to_mesh(mesh)
    shape.free()
    return item(name, mesh, material)


def sheet(name, rows, material, closed=False):
    """A grid of points as one smooth surface."""
    columns = len(rows[0])
    points = [point for row in rows for point in row]
    faces = [
        (i * columns + j, i * columns + (j + 1) % columns, (i + 1) * columns + (j + 1) % columns, (i + 1) * columns + j)
        for i in range(len(rows) - 1)
        for j in range(columns if closed else columns - 1)
    ]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    made = item(name, mesh, material)
    shape = bmesh.new()
    shape.from_mesh(mesh)
    bmesh.ops.remove_doubles(shape, verts=shape.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
    shape.to_mesh(mesh)
    shape.free()
    return made


def cushion(name, size, middle, turn, square, spans, material, lumps):
    """A stuffed bag: a ball pushed out towards a box. `square` under 1 is boxier."""
    around, up = spans
    rows = []
    for tilt in np.linspace(-math.pi / 2, math.pi / 2, up + 1):
        row = []
        for angle in np.linspace(0, math.tau, around, endpoint=False):
            flat = lambda value, power: math.copysign(abs(value) ** power, value)  # noqa: E731
            x = flat(math.cos(tilt), 0.6) * flat(math.cos(angle), square)
            y = flat(math.cos(tilt), 0.6) * flat(math.sin(angle), square)
            z = flat(math.sin(tilt), 0.6)
            z += lumps * (math.sin(x * 5.1 + 1.3) * math.cos(y * 7.3) + 0.6 * math.sin(x * 11 + y * 9))
            x, y, z = x * size[0] / 2, y * size[1] / 2, z * size[2] / 2
            across, along = x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn)
            row.append((middle[0] + across, middle[1] + along, middle[2] + z))
        rows.append(row)
    return sheet(name, rows, material, closed=True)


def blanket(name, rows, fine, material):
    """Wool over the mattress and down both sides, hung in soft folds and tucked in at the foot."""
    section = [(-0.545, 0.315), (-0.54, 0.4), (-0.532, 0.48), (-0.505, 0.54), (-0.45, 0.574), (-0.28, 0.588), (-0.1, 0.592)]
    section += [(-x, z) for x, z in reversed(section)]
    if fine:
        section = [
            tuple(np.array(a) + (np.array(b) - np.array(a)) * step / 4)
            for a, b in zip(section, section[1:])
            for step in range(4)
        ] + [section[-1]]
    grid = []
    # The turned-back edge is a step up, and its own rows keep that step sharp.
    along = sorted([*np.linspace(TURNED, TUCKED, rows), TURNED + FOLD - 0.008, TURNED + FOLD + 0.008])
    for y in [TURNED - 0.004, *along, TUCKED + 0.012]:
        row = []
        for x, z in section:
            hang = min(1.0, max(0.0, (0.56 - z) / 0.2))
            side = math.copysign(1, x)
            out = 0.010 * math.sin(y * 9.5 + side) + 0.006 * math.sin(y * 21 + 2 * side)
            hem = 0.014 * math.sin(y * 5.2 + side * 1.7)
            top = 0.006 * math.sin(x * 8 + y * 5) + 0.004 * math.sin(x * 17 - y * 12)
            thick = 0.012 if y < TURNED + FOLD else 0.0
            up = z + hem * hang + top * (1 - hang) + thick * (1 - 0.4 * hang)
            if y < TURNED:
                up -= 0.034 * (1 - hang)
            if y > TUCKED:
                up -= 0.12 * (1 - hang)
            row.append((x + side * (out * hang + thick * 0.5 * hang), y, up))
        grid.append(row)
    return sheet(name, grid, material)


def bed(fine, looks):
    """Every part of the bed, for the picture (`fine`) or for the game."""
    spans, bevel = (3, 0.006) if fine else (1, 0.007)
    upright, lengthways, across, linen, wool = looks
    parts = []

    def add(name, low, high, material):
        parts.append(board(name, low, high, bevel, spans, material))

    for side in (-1, 1):
        for end, tall in ((-1, 1.0), (1, 0.7)):
            x, y = side * SIDE, end * END
            add(f"post-{side}-{end}", (x - POST / 2, y - POST / 2, 0), (x + POST / 2, y + POST / 2, tall), upright)
        x = side * (SIDE + 0.004)
        add(f"rail-{side}", (x - RAIL / 2, -END, 0.24), (x + RAIL / 2, END, 0.42), lengthways)
    inside = SIDE - POST / 2 + 0.01
    for number, (low, high) in enumerate(((0.24, 0.585), (0.59, 0.745), (0.75, 0.9))):
        add(f"head-{number}", (-inside, -END - 0.015, low), (inside, -END + 0.015, high), across)
    add("head-beam", (-inside, -END - 0.026, 0.9), (inside, -END + 0.026, 0.955), across)
    for number, (low, high) in enumerate(((0.24, 0.43), (0.435, 0.6))):
        add(f"foot-{number}", (-inside, END - 0.015, low), (inside, END + 0.015, high), across)
    add("foot-beam", (-inside, END - 0.026, 0.6), (inside, END + 0.026, 0.65), across)
    add("bottom", (-inside, -END, 0.27), (inside, END, 0.3), lengthways)

    more = 3 if fine else 1
    parts.append(cushion("mattress", (0.93, 1.88, 0.24), (0, 0, 0.45), 0, 0.22, (20 * more, 6 * more), linen, 0.03))
    parts.append(cushion("pillow", (0.64, 0.37, 0.15), (0.02, -0.71, 0.615), 0.06, 0.5, (16 * more, 6 * more), linen, 0.05))
    parts.append(blanket("blanket", 13 * more, fine, wool))
    return parts


def wood(name, run):
    """Old oak, its grain drawn out along the board, darker where hands and feet have worn it."""
    material, node = material_tools(name)
    place = node("ShaderNodeNewGeometry").outputs["Position"]
    own = node("ShaderNodeObjectInfo").outputs["Random"]
    drawn = node("ShaderNodeVectorMath", {0: place, 1: run}, operation="MULTIPLY").outputs[0]
    moved = node("ShaderNodeVectorMath", {0: drawn, 1: node("ShaderNodeVectorMath", {0: (37.0, 53.0, 71.0), "Scale": own}, operation="SCALE").outputs[0]}, operation="ADD").outputs[0]
    grain = node("ShaderNodeTexNoise", {"Vector": moved, "Scale": 1.0, "Detail": 6.0, "Roughness": 0.6}).outputs["Fac"]
    ramp = node("ShaderNodeValToRGB", {"Fac": grain})
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.32, 0.7
    ramp.color_ramp.elements[0].color = (0.075, 0.038, 0.019, 1)
    ramp.color_ramp.elements[1].color = (0.27, 0.15, 0.075, 1)
    shade = node("ShaderNodeMapRange", {"Value": own, "To Min": 0.78, "To Max": 1.15}).outputs["Result"]
    colour = node("ShaderNodeVectorMath", {0: ramp.outputs["Color"], 1: shade}, operation="MULTIPLY").outputs[0]
    finish(node, colour, grain, 0.5)
    return material


def cloth(name, colour_at):
    """Woven stuff: `colour_at(node, place)` gives its colour, and the threads are laid over it."""
    material, node = material_tools(name)
    place = node("ShaderNodeNewGeometry").outputs["Position"]
    threads = node("ShaderNodeTexNoise", {"Vector": place, "Scale": 190.0, "Detail": 2.0}).outputs["Fac"]
    worn = node("ShaderNodeTexNoise", {"Vector": place, "Scale": 7.0, "Detail": 5.0}).outputs["Fac"]
    fine = node("ShaderNodeMapRange", {"Value": threads, "From Min": 0.3, "From Max": 0.7, "To Min": 0.78, "To Max": 1.14}).outputs["Result"]
    broad = node("ShaderNodeMapRange", {"Value": worn, "From Min": 0.3, "From Max": 0.7, "To Min": 0.82, "To Max": 1.1}).outputs["Result"]
    colour = colour_at(node, place)
    for factor in (fine, broad):
        colour = node("ShaderNodeVectorMath", {0: colour, 1: factor}, operation="MULTIPLY").outputs[0]
    finish(node, colour, threads, 0.4)
    return material


def linen_colour(node, _):
    return node("ShaderNodeCombineXYZ", {"X": 0.6, "Y": 0.52, "Z": 0.39}).outputs[0]


def wool_colour(node, place):
    """Madder red, with bands of undyed and woad-blue yarn, and the undyed back where it is turned over."""
    y = node("ShaderNodeSeparateXYZ", {"Vector": place}).outputs["Y"]
    share = node("ShaderNodeMapRange", {"Value": y, "From Min": TURNED, "From Max": TUCKED}).outputs["Result"]
    ramp = node("ShaderNodeValToRGB", {"Fac": share})
    ramp.color_ramp.interpolation = "CONSTANT"
    red, cream, blue = (0.27, 0.045, 0.03, 1), (0.52, 0.43, 0.3, 1), (0.045, 0.085, 0.16, 1)
    fold = FOLD / (TUCKED - TURNED)
    bands = [(0.0, cream), (fold, red)]
    for start in (0.2, 0.79):
        bands += [(start, cream), (start + 0.018, red), (start + 0.03, blue), (start + 0.07, red), (start + 0.082, cream), (start + 0.1, red)]
    for number, (at, colour) in enumerate(bands):
        made = ramp.color_ramp.elements[number] if number < 2 else ramp.color_ramp.elements.new(at)
        made.position, made.color = at, colour
    return ramp.outputs["Color"]


def joined(parts):
    """One mesh of every part, smooth over soft edges and sharp over hard ones, laid out flat for its picture."""
    bpy.ops.object.select_all(action="DESELECT")
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    whole = bpy.context.object
    whole.name = whole.data.name = "near"
    # Nobody sees it from underneath.
    shape = bmesh.new()
    shape.from_mesh(whole.data)
    under = [face for face in shape.faces if face.normal.z < -0.95 and face.calc_center_median().z < 0.3]
    bmesh.ops.delete(shape, geom=under, context="FACES")
    shape.to_mesh(whole.data)
    shape.free()
    whole.data.shade_smooth()
    whole.data.set_sharp_from_angle(angle=math.radians(50))
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")
    return whole


def main():
    out = os.path.join(os.getcwd(), "public", "models")
    os.makedirs(out, exist_ok=True)
    clean_scene()
    looks = (
        wood("upright", (60, 60, 4)),
        wood("lengthways", (60, 4, 60)),
        wood("across", (4, 60, 60)),
        cloth("linen", linen_colour),
        cloth("wool", wool_colour),
    )
    detailed = bed(True, looks)
    for part in detailed:
        part.data.shade_smooth()
        part.data.set_sharp_from_angle(angle=math.radians(50))
    shell = joined(bed(False, looks))
    reach = 0.014
    colour = bake(detailed, shell, SIZE, "DIFFUSE", 16, reach)
    bpy.ops.mesh.primitive_plane_add(size=8)
    shade = bake(detailed, shell, SIZE, "AO", 64, reach)
    write_webp(to_srgb(colour * (0.2 + 0.8 * shade)), os.path.join(out, "bed-colour.webp"), 86)
    export_levels([shell], os.path.join(out, "bed.glb"))


main()
