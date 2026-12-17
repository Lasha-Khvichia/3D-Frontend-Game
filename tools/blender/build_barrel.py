"""Builds the village's oak barrel, inside Blender.

Run headless from the repository root:

    D:/Blender/blender.exe --background --factory-startup \
        --python tools/blender/build_barrel.py -- <scan cache folder>

It models a detailed barrel (sixteen staves, four riveted iron hoops, a head of
five boards), bakes it, and writes into public/models/:

- barrel.glb: three detail levels, `near`, `mid` and `far`, geometry only.
- barrel-colour.webp: the colour, with the shade in its corners.
- barrel-relief.webp: the normal map of the grooves, the hoops and the grain.

Both pictures are 512 x 1024. The top half is the side, HALF the way round: it
goes round the barrel twice, so every texel is worth two. Its seam lies in the
groove between two staves. The bottom half is the head, seen from above.

The oak is one CC0 scan from Poly Haven, downloaded once into the cache folder.
"""
import math
import os
import sys
import urllib.request

import bpy
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from bake_model import bake, clean_scene, export_levels, to_srgb, write_webp  # noqa: E402

SCAN = "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/oak_veneer_01/oak_veneer_01_diff_2k.jpg"

# Metres. The game's collider and placing read the same two, in barrelShape.ts.
HEIGHT = 0.9
BELLY = 0.335
END = 0.275
# The rim's thickness, and how far the head sits below it.
RIM = 0.026
HEAD_DROP = 0.03

STAVES = 16
GROOVE = 0.0045
# Each hoop: its middle as a share of the height, and its width in metres.
HOOPS = ((0.045, 0.045), (0.27, 0.038), (0.73, 0.038), (0.955, 0.045))
HOOP_THICK = 0.0035

SIZE = (512, 1024)
# Rows of the picture: the side, then the head's disc, with a margin between.
SIDE_TOP, SIDE_BOTTOM = 10, 500
DISC_MIDDLE, DISC_RADIUS = 764, 246

# Detail levels: sides round, spans between hoops, and whether hoops, rim and
# dropped head are real. Each is the coarsest whose outline stays within a
# pixel of the detailed one at the distance the game switches to it.
LEVELS = (("near", 28, 3, True, True), ("mid", 14, 4, False, True), ("far", 8, 2, False, False))

random = np.random.default_rng(1850)


def radius(share):
    """The barrel's smooth radius at a share of its height."""
    return END + (BELLY - END) * (1 - (2 * share - 1) ** 2)


def side_normal(share, angle):
    slope = (BELLY - END) * -4 * (2 * share - 1) / HEIGHT
    length = math.hypot(1, slope)
    return (math.cos(angle) / length, math.sin(angle) / length, -slope / length)


def side_uv(turn, share):
    """`turn` is the share of the way round; the picture goes round twice."""
    row = SIDE_BOTTOM + (SIDE_TOP - SIDE_BOTTOM) * share
    return (turn * 2, 1 - row / SIZE[1])


def disc_uv(x, y):
    scale = DISC_RADIUS / (END + 0.002)
    return (0.5 + x * scale / SIZE[0], 1 - (DISC_MIDDLE - y * scale) / SIZE[1])


class Builder:
    """Faces with a normal and a UV per corner, gathered into one mesh.

    Faces that meet share their points. Left apart, every corner would be
    shipped once for each face round it, and the file was nearly twice the size.
    """

    def __init__(self):
        self.points, self.faces, self.normals, self.uvs = {}, [], [], []

    def face(self, corners):
        indices = []
        for point, normal, uv in corners:
            key = tuple(round(value, 6) for value in point)
            indices.append(self.points.setdefault(key, len(self.points)))
            self.normals.append(normal)
            self.uvs.append(uv)
        self.faces.append(tuple(indices))

    def build(self, name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(list(self.points), [], self.faces)
        layer = mesh.uv_layers.new(name="uv")
        layer.data.foreach_set("uv", np.array(self.uvs, dtype=np.float32).ravel())
        mesh.shade_smooth()
        mesh.normals_split_custom_set([tuple(normal) for normal in self.normals])
        item = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(item)
        return item


def ring_profile(spans, hoops):
    """(share of height, how far off the smooth side), bottom to top."""
    if not hoops:
        return [(i / spans, 0.0) for i in range(spans + 1)]
    profile = []
    bevel = 0.002 / HEIGHT
    edges = [0.0]
    for middle, width in HOOPS:
        low, high = middle - width / HEIGHT / 2, middle + width / HEIGHT / 2
        profile += [(edges[-1] + (low - edges[-1]) * i / spans, 0.0) for i in range(spans)]
        profile += [(low, 0.0), (low + bevel, HOOP_THICK), (high - bevel, HOOP_THICK)]
        edges.append(high)
    profile += [(edges[-1] + (1 - edges[-1]) * i / spans, 0.0) for i in range(spans + 1)]
    # The first and last spans are a few millimetres: one step is enough there.
    kept = []
    for step in profile:
        if not kept or step[0] - kept[-1][0] > 0.0015 or step[1] != kept[-1][1]:
            kept.append(step)
    return kept


def level(name, sides, spans, hoops, rim):
    """One shipped detail level: closed at the top, open underneath, where it stands."""
    shape = Builder()
    angles = [math.tau * k / sides for k in range(sides + 1)]
    profile = ring_profile(spans, hoops)
    for (low, low_off), (high, high_off) in zip(profile, profile[1:]):
        for k in range(sides):
            corners = []
            for share, off, j in ((low, low_off, k), (low, low_off, k + 1), (high, high_off, k + 1), (high, high_off, k)):
                angle, r = angles[j], radius(share) + off
                tilt = 0.9 if high_off > low_off else -0.9 if high_off < low_off else 0
                nx, ny, nz = side_normal(share, angle)
                normal = np.array((nx, ny, nz - tilt))
                normal /= np.linalg.norm(normal)
                point = (math.cos(angle) * r, math.sin(angle) * r, share * HEIGHT)
                corners.append((point, tuple(normal), side_uv(j / sides, share)))
            shape.face(corners)

    def flat(r, height, j, tilt=0.0):
        x, y = math.cos(angles[j]) * r, math.sin(angles[j]) * r
        inward = (-math.cos(angles[j]) * tilt, -math.sin(angles[j]) * tilt, 1 - tilt)
        return ((x, y, height), inward, disc_uv(x, y))

    head_radius, head_height = END, HEIGHT
    if rim:
        inner, head_radius, head_height = END - RIM, END - RIM - 0.004, HEIGHT - HEAD_DROP
        for k in range(sides):
            shape.face([flat(END, HEIGHT, k), flat(END, HEIGHT, k + 1), flat(inner, HEIGHT, k + 1), flat(inner, HEIGHT, k)])
            shape.face(
                [
                    flat(inner, HEIGHT, k, 0.95),
                    flat(inner, HEIGHT, k + 1, 0.95),
                    flat(head_radius, head_height, k + 1, 0.95),
                    flat(head_radius, head_height, k, 0.95),
                ]
            )
    shape.face([flat(head_radius, head_height, k) for k in range(sides)])
    return shape.build(name)


def bake_shell():
    """What the detailed barrel is baked onto: half the side, and the head seen from above."""
    shape = Builder()
    around, up = 48, 60
    for i in range(up):
        for k in range(around):
            corners = []
            for share, j in ((i / up, k), (i / up, k + 1), ((i + 1) / up, k + 1), ((i + 1) / up, k)):
                angle, r = math.pi * j / around, radius(share)
                point = (math.cos(angle) * r, math.sin(angle) * r, share * HEIGHT)
                corners.append((point, side_normal(share, angle), side_uv(j / around / 2, share)))
            shape.face(corners)
    for k in range(96):
        corners = [((0, 0, HEIGHT), (0, 0, 1), disc_uv(0, 0))]
        for j in (k, k + 1):
            x, y = math.cos(math.tau * j / 96) * END, math.sin(math.tau * j / 96) * END
            corners.append(((x, y, HEIGHT), (0, 0, 1), disc_uv(x, y)))
        shape.face(corners)
    return shape.build("shell")


def solid(name, points, faces, uvs, tones, material):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    layer = mesh.uv_layers.new(name="grain")
    index = np.empty(len(mesh.loops), dtype=np.int32)
    mesh.loops.foreach_get("vertex_index", index)
    layer.data.foreach_set("uv", np.array(uvs, dtype=np.float32)[index].ravel())
    tone = mesh.attributes.new("tone", "FLOAT", "POINT")
    tone.data.foreach_set("value", np.array(tones, dtype=np.float32))
    mesh.shade_smooth()
    mesh.materials.append(material)
    item = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(item)
    return item


def grid_faces(rows, columns, start=0):
    return [
        (start + i * columns + j, start + i * columns + j + 1, start + (i + 1) * columns + j + 1, start + (i + 1) * columns + j)
        for i in range(rows - 1)
        for j in range(columns - 1)
    ]


def detailed_staves(material):
    """Each stave bowed, rounded at its edges and a little proud or shy of its neighbours."""
    half = random.uniform(0.82, 1.18, STAVES // 2)
    widths = np.tile(half / half.sum() * math.pi, 2)
    proud = np.tile(random.uniform(-0.0014, 0.0014, STAVES // 2), 2)
    starts = np.concatenate([[0], np.cumsum(widths)[:-1]])
    across = np.array([0, 0.015, 0.045, 0.1, 0.3, 0.5, 0.7, 0.9, 0.955, 0.985, 1])
    sunk = np.array([1, 0.45, 0.12, 0, 0, 0, 0, 0, 0.12, 0.45, 1]) * GROOVE
    along = np.linspace(0, 1, 49)
    points, faces, uvs, tones = [], [], [], []
    for stave in range(STAVES):
        shift, start = random.uniform(0, 1, 2), len(points)
        tone = random.uniform(0.72, 1.12)
        # The end grain is a strip of its own: joined to the side, the shading
        # would bend smoothly over the rim as if it were rolled.
        rows = [(share, False) for share in along] + [(1.0, False), (1.0, True)]
        for share, inner in rows:
            for where, depth in zip(across, sunk):
                angle = starts[stave] + widths[stave] * where
                r = END - RIM if inner else radius(share) + proud[stave] - depth
                points.append((math.cos(angle) * r, math.sin(angle) * r, share * HEIGHT))
                uvs.append((shift[0] + where * widths[stave] * BELLY / 1.1, shift[1] + share * HEIGHT / 1.1))
                tones.append(tone)
        faces += grid_faces(len(along), len(across), start)
        faces += grid_faces(2, len(across), start + len(along) * len(across))
    return solid("staves", points, faces, uvs, tones, material)


def detailed_hoops(material):
    """Four bands with softened edges, and a pair of rivets on each where its ends lap."""
    section = [(-0.5, 0.0), (-0.5, 0.6), (-0.44, 0.95), (-0.3, 1.0), (0.3, 1.0), (0.44, 0.95), (0.5, 0.6), (0.5, 0.0)]
    points, faces, uvs, tones = [], [], [], []
    around = 193
    for middle, width in HOOPS:
        start = len(points)
        for share_off, off in section:
            share = min(max(middle + share_off * width / HEIGHT, 0), 1)
            for j in range(around):
                angle = math.tau * j / (around - 1)
                r = radius(share) + off * HOOP_THICK
                points.append((math.cos(angle) * r, math.sin(angle) * r, share * HEIGHT))
                uvs.append((0, 0))
                tones.append(1)
        faces += grid_faces(len(section), around, start)
        for lap in (0.07, 0.2, math.pi + 0.07, math.pi + 0.2):
            add_rivet(points, faces, uvs, tones, lap, middle)
    return solid("hoops", points, faces, uvs, tones, material)


def add_rivet(points, faces, uvs, tones, angle, share):
    size, start, columns = 0.0085, len(points), 17
    base = radius(share) + HOOP_THICK * 0.9
    out = np.array(side_normal(share, angle))
    side = np.array((-math.sin(angle), math.cos(angle), 0))
    up = np.cross(out, side)
    middle = np.array((math.cos(angle) * base, math.sin(angle) * base, share * HEIGHT))
    for tilt in np.linspace(0, math.pi / 2, 6):
        for j in range(columns):
            turn = math.tau * j / (columns - 1)
            flat = side * math.cos(turn) + up * math.sin(turn)
            points.append(tuple(middle + flat * size * math.cos(tilt) + out * size * 0.5 * math.sin(tilt)))
            uvs.append((0, 0))
            tones.append(1.25)
    faces += grid_faces(6, columns, start)


def detailed_head(material):
    """Five boards let into the rim, with a bung in the middle one."""
    inner, boards = END - RIM + 0.002, 5
    points, faces, uvs, tones = [], [], [], []
    edges = np.linspace(-inner, inner, boards + 1) + np.concatenate([[0], random.uniform(-0.008, 0.008, boards - 1), [0]])
    across = np.array([0, 0.02, 0.06, 0.14, 0.5, 0.86, 0.94, 0.98, 1])
    sunk = np.array([1, 0.45, 0.12, 0, 0, 0, 0.12, 0.45, 1]) * GROOVE
    for board in range(boards):
        shift, start = random.uniform(0, 1, 2), len(points)
        tone, drop = random.uniform(0.75, 1.1), random.uniform(0, 0.0015)
        for run in np.linspace(-1, 1, 25):
            for where, depth in zip(across, sunk):
                x = edges[board] + (edges[board + 1] - edges[board]) * where
                reach = math.sqrt(max(inner**2 - x**2, 0))
                points.append((x, run * reach, HEIGHT - HEAD_DROP - drop - depth))
                uvs.append((shift[0] + where * 0.1, shift[1] + run * reach / 1.1))
                tones.append(tone)
        faces += grid_faces(25, len(across), start)
    start = len(points)
    for r, height in ((0.026, 0.0), (0.026, 0.006), (0.023, 0.008), (0.0, 0.008)):
        for j in range(33):
            angle = math.tau * j / 32
            x, y = 0.012 + math.cos(angle) * r, 0.11 + math.sin(angle) * r
            points.append((x, y, HEIGHT - HEAD_DROP + height))
            uvs.append((0.4 + x, 0.2 + y))
            tones.append(0.6)
    faces += grid_faces(4, 33, start)
    return solid("head", points, faces, uvs, tones, material)


def material_tools(name):
    material = bpy.data.materials.new(name)
    tree = material.node_tree
    tree.nodes.clear()

    def node(kind, inputs=None, **settings):
        made = tree.nodes.new(kind)
        for key, value in settings.items():
            setattr(made, key, value)
        for key, value in (inputs or {}).items():
            if isinstance(value, bpy.types.NodeSocket):
                tree.links.new(value, made.inputs[key])
            else:
                made.inputs[key].default_value = value
        return made

    return material, node


def finish(node, colour, height, strength):
    """Colour and bumps into a plain diffuse surface, which is all a bake needs."""
    bump = node("ShaderNodeBump", {"Height": height, "Strength": strength, "Distance": 0.002})
    surface = node("ShaderNodeBsdfDiffuse", {"Color": colour, "Normal": bump.outputs["Normal"]})
    node("ShaderNodeOutputMaterial", {"Surface": surface.outputs[0]})


def oak(scan, name, streaks_run):
    """The scan's grain, aged: browner, each board its own shade, and darker low down and by the iron."""
    material, node = material_tools(name)
    image = bpy.data.images.load(scan)
    image.colorspace_settings.name = "sRGB"
    grain = node("ShaderNodeTexImage", image=image).outputs["Color"]
    place = node("ShaderNodeNewGeometry").outputs["Position"]
    height = node("ShaderNodeSeparateXYZ", {"Vector": place}).outputs["Z"]
    tone = node("ShaderNodeAttribute", attribute_name="tone").outputs["Fac"]
    blotch = node("ShaderNodeTexNoise", {"Vector": place, "Scale": 9.0, "Detail": 6.0}).outputs["Fac"]
    # Noise drawn out along the boards, the way damp and dirt run.
    streaks = node("ShaderNodeVectorMath", {0: place, 1: streaks_run}, operation="MULTIPLY")
    streak = node("ShaderNodeTexNoise", {"Vector": streaks.outputs[0], "Scale": 1.0, "Detail": 5.0}).outputs["Fac"]

    age = node("ShaderNodeValToRGB", {"Fac": streak})
    age.color_ramp.elements[0].position, age.color_ramp.elements[1].position = 0.3, 0.72
    age.color_ramp.elements[0].color = (0.3, 0.27, 0.25, 1)
    age.color_ramp.elements[1].color = (1, 1, 1, 1)
    damp = node("ShaderNodeValToRGB", {"Fac": height})
    for element, (at, shade) in zip(damp.color_ramp.elements, ((0.0, 0.42), (0.2, 1.0))):
        element.position, element.color = at, (shade, shade, shade, 1)
    for middle, _ in HOOPS[1:3]:
        for offset, shade in ((-0.06, 1.0), (-0.022, 0.5), (0.022, 0.5), (0.05, 1.0)):
            element = damp.color_ramp.elements.new(middle * HEIGHT + offset)
            element.color = (shade, shade * 0.97, shade * 0.93, 1)
    patches = node("ShaderNodeMapRange", {"Value": blotch, "From Min": 0.35, "From Max": 0.65, "To Min": 0.72, "To Max": 1.1})

    colour = grain
    for factor in ((0.5, 0.36, 0.25), age.outputs["Color"], damp.outputs["Color"], tone, patches.outputs["Result"]):
        mixed = node("ShaderNodeVectorMath", {0: colour, 1: factor}, operation="MULTIPLY")
        colour = mixed.outputs[0]
    bumps = node("ShaderNodeMath", {0: streak, 1: node("ShaderNodeRGBToBW", {"Color": grain}).outputs[0]}, operation="ADD")
    finish(node, colour, bumps.outputs[0], 0.35)
    return material


def iron():
    """Forged bands gone brown: dark metal where hands and rain have rubbed it, rust elsewhere."""
    material, node = material_tools("iron")
    place = node("ShaderNodeNewGeometry").outputs["Position"]
    tone = node("ShaderNodeAttribute", attribute_name="tone").outputs["Fac"]
    rust = node("ShaderNodeTexNoise", {"Vector": place, "Scale": 26.0, "Detail": 8.0, "Roughness": 0.65}).outputs["Fac"]
    ramp = node("ShaderNodeValToRGB", {"Fac": rust})
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.4, 0.68
    ramp.color_ramp.elements[0].color = (0.042, 0.038, 0.036, 1)
    ramp.color_ramp.elements[1].color = (0.125, 0.058, 0.03, 1)
    colour = node("ShaderNodeVectorMath", {0: ramp.outputs["Color"], 1: tone}, operation="MULTIPLY").outputs[0]
    pits = node("ShaderNodeTexNoise", {"Vector": place, "Scale": 120.0, "Detail": 4.0}).outputs["Fac"]
    finish(node, colour, pits, 0.5)
    return material


def ground():
    """Never baked itself: it only darkens the barrel's foot, as the real ground does."""
    bpy.ops.mesh.primitive_plane_add(size=6)
    return bpy.context.object


def fetch(cache):
    os.makedirs(cache, exist_ok=True)
    path = os.path.join(cache, os.path.basename(SCAN))
    if not os.path.exists(path):
        request = urllib.request.Request(SCAN, headers={"User-Agent": "model-textures/1.0"})
        with urllib.request.urlopen(request, timeout=120) as response, open(path, "wb") as out:
            out.write(response.read())
    return path


def main():
    arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if not arguments:
        raise SystemExit("usage: blender --background --python build_barrel.py -- <cache>")
    out = os.path.join(os.getcwd(), "public", "models")
    os.makedirs(out, exist_ok=True)

    clean_scene()
    scan = fetch(os.path.abspath(arguments[0]))
    upright, level_boards = oak(scan, "staves", (70, 70, 5)), oak(scan, "boards", (70, 5, 70))
    detailed = [detailed_staves(upright), detailed_hoops(iron()), detailed_head(level_boards)]
    shell = bake_shell()
    reach = HEAD_DROP + 0.012
    colour = bake(detailed, shell, SIZE, "DIFFUSE", 16, reach)
    relief = bake(detailed, shell, SIZE, "NORMAL", 32, reach)
    ground()
    shade = bake(detailed, shell, SIZE, "AO", 96, reach)
    # Three quarters of the corner shade: the game adds its own ambient and shadows on top.
    write_webp(to_srgb(colour * (0.25 + 0.75 * shade)), os.path.join(out, "barrel-colour.webp"), 88)
    write_webp(relief, os.path.join(out, "barrel-relief.webp"), 90)
    levels = [level(*numbers) for numbers in LEVELS]
    export_levels(levels, os.path.join(out, "barrel.glb"))


main()
