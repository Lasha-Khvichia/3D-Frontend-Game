"""Paints the sheet every crown is hung with: eight twigs full of leaves, seen straight on.

The leaves of the broad-leaved trees are modelled here, one by one, hung on a
twig and photographed. The spruce's boughs are put together from Poly Haven's
photographed fir twigs. The sheet holds no colour of its own: each point is how
much lighter, darker, yellower or browner it is than the leaves' own colour,
which the game gives by kind and by day of the year.

Its four numbers are not a colour. Red and green are the leaves' light, and the
game works the blue out of them. Blue is the bare twigs, those behind the leaves
too. Alpha is more than the leaves' edge: each leaf that falls in autumn has a
number of its own between `FIRST_TO_FALL` and `LAST_TO_FALL`. The game raises
the line below which no leaf is drawn, and they go one by one until only the
twigs are left.
"""
import math

import bpy
import numpy as np
from scene_tools import as_image, clean_scene, halved, photograph, read_picture, spread, to_srgb, write_webp

TILE = 512
COLUMNS, ROWS = 4, 2
# Left to right, top row first. The game's `leafSheet.ts` has the same list.
TILES = ["oak-a", "oak-b", "birch-a", "birch-b", "willow", "hazel", "spruce-a", "spruce-b"]
# Stored halved, so that a leaf can be up to twice as light as its colour.
STORED = 0.5
# Values are rounded to this many steps, or a lossless file would be five times as large.
STEPS = 63
# The game's `leafSheet.ts` has the same two.
FIRST_TO_FALL, LAST_TO_FALL = 0.52, 0.94
LEAF = 256


def leaf_outline(kind, t):
    """Half a leaf's width, as a share of its length, at `t` from stalk to tip."""
    if kind == "oak":
        body = 0.31 * np.sin(np.pi * np.clip(t, 0, 1) ** 1.35) ** 0.75
        lobes = 0.5 + 0.5 * np.cos(2 * np.pi * (4.6 * t ** 0.92 + 0.42))
        return body * (0.62 + 0.38 * lobes ** 0.6) + 0.012
    if kind == "birch":
        body = 0.43 * np.sin(np.pi * np.clip(t, 0, 1) ** 0.55) ** 0.95 * (1 - t) ** 0.32
        return body * (1 + 0.09 * np.abs(((t * 11) % 1) - 0.5) - 0.02)
    if kind == "hazel":
        body = 0.47 * np.sin(np.pi * np.clip(t, 0, 1) ** 0.82) ** 0.6 * (1 - 0.35 * t)
        return body * (1 + 0.1 * np.abs(((t * 12) % 1) - 0.5) - 0.02)
    return 0.098 * np.sin(np.pi * np.clip(t, 0, 1) ** 0.8) ** 0.9


VEINS = {"oak": (4.6, 0.9), "birch": (6.5, 1.0), "hazel": (7.5, 0.95), "willow": (14, 2.6)}
STALK = 0.09


def paint_leaf(rng, kind):
    """One leaf, tip up, as a square picture: its light and shade, and its edge."""
    y, x = np.mgrid[0:LEAF, 0:LEAF]
    across = np.abs((x + 0.5) / LEAF - 0.5)
    along = 1 - (y + 0.5) / LEAF
    t = (along - STALK) / (1 - STALK)
    wide = np.where((t >= 0) & (t <= 1), leaf_outline(kind, np.clip(t, 0, 1)), 0)
    stalk = np.where(t < 0.02, 0.011, 0)
    edge = np.maximum(wide, stalk)
    alpha = np.clip((edge - across) * LEAF + 0.5, 0, 1)
    veins, slope = VEINS[kind]
    run = (t * veins - across / np.maximum(0.05, 0.4) * slope * veins * 0.42) % 1
    vein = np.exp(-(((run - 0.5) / 0.09) ** 2)) * np.clip(across * 14, 0, 1)
    rib = np.exp(-((across / 0.012) ** 2))
    fold = np.sin((run - 0.5) * 2 * np.pi)
    light = 1 + 0.1 * vein + 0.3 * rib + 0.05 * fold + 0.16 * np.clip(across / np.maximum(edge, 0.01), 0, 1) ** 3
    grain = np.kron(rng.normal(size=(LEAF // 8, LEAF // 8)), np.ones((8, 8))) * 0.02
    light = (light + grain)[..., None]
    yellow = np.stack([0.22 * vein + 0.5 * rib, 0.12 * vein + 0.25 * rib, 0 * rib], axis=-1)
    colour = np.array([0.235, 0.36, 0.115]) * light * (1 + yellow * 0.6)
    colour = np.where((t < 0.02)[..., None], np.array([0.42, 0.36, 0.18]), colour)
    return np.dstack([np.clip(colour, 0, 1), alpha]).astype(np.float32)


def leafy_material(name, picture, translucent=0.42):
    """A leaf that lets some of the light through, each one a little different from the next."""
    material = bpy.data.materials.new(name)
    tree = material.node_tree
    tree.nodes.clear()
    make, link = tree.nodes.new, tree.links.new
    image = make("ShaderNodeTexImage")
    image.image = picture
    own = make("ShaderNodeAttribute")
    own.attribute_name = "own"
    mixed = make("ShaderNodeMix")
    mixed.data_type, mixed.blend_type = "RGBA", "MULTIPLY"
    mixed.inputs["Factor"].default_value = 1
    colour_in = [socket for socket in mixed.inputs if socket.type == "RGBA"]
    colour_out = next(socket for socket in mixed.outputs if socket.type == "RGBA")
    link(image.outputs["Color"], colour_in[0])
    link(own.outputs["Color"], colour_in[1])
    diffuse, through = make("ShaderNodeBsdfDiffuse"), make("ShaderNodeBsdfTranslucent")
    link(colour_out, diffuse.inputs["Color"])
    link(colour_out, through.inputs["Color"])
    both, cut, clear = make("ShaderNodeMixShader"), make("ShaderNodeMixShader"), make("ShaderNodeBsdfTransparent")
    both.inputs[0].default_value = translucent
    link(diffuse.outputs[0], both.inputs[1])
    link(through.outputs[0], both.inputs[2])
    link(image.outputs["Alpha"], cut.inputs[0])
    link(clear.outputs[0], cut.inputs[1])
    # Instead of itself it can show its leaf's number, for the second photograph.
    number, shown = make("ShaderNodeEmission"), make("ShaderNodeMixShader")
    link(own.outputs["Alpha"], number.inputs["Color"])
    shown.name = "shows-number"
    shown.inputs[0].default_value = 0
    link(both.outputs[0], shown.inputs[1])
    link(number.outputs[0], shown.inputs[2])
    link(shown.outputs[0], cut.inputs[2])
    link(cut.outputs[0], make("ShaderNodeOutputMaterial").inputs["Surface"])
    return material


class Sheets:
    """Bent leaves and lengths of twig, gathered into one mesh."""

    def __init__(self):
        self.points, self.faces, self.uvs, self.tints = [], [], [], []

    def leaf(self, foot, along, facing, length, fold, curl, tint, number=1.0, across=1.0, box=(0, 0, 1, 1)):
        """A sheet of 2 by 5 squares, folded along its rib and curled along its length."""
        along = along / np.linalg.norm(along)
        side = np.cross(along, facing)
        side = side / np.linalg.norm(side)
        facing = np.cross(side, along)
        first = len(self.points)
        for row in range(6):
            t = row / 5
            for column in (-1, 0, 1):
                bend = facing * (abs(column) * fold * 0.5 - curl * (t - 0.25) ** 2) * length
                self.points.append(foot + along * length * t * (1 - 0.1 * curl) + side * column * 0.5 * length * across + bend)
        for row in range(5):
            for column in range(2):
                at = first + row * 3 + column
                self.faces.append((at, at + 1, at + 4, at + 3))
                left, low, right, high = box
                for u, v in ((column, row), (column + 1, row), (column + 1, row + 1), (column, row + 1)):
                    self.uvs.append((left + (right - left) * u / 2, low + (high - low) * v / 5))
                    self.tints.append((*tint, number))

    def twig(self, points, start, end, tint):
        """A flat ribbon turned to the camera: at this size nobody sees that it is not round."""
        for low, (a, b) in enumerate(zip(points, points[1:])):
            thick = [start + (end - start) * (low + step) / (len(points) - 1) for step in (0, 1)]
            along = (b - a) / max(1e-6, np.linalg.norm(b - a))
            side = np.array([along[1], -along[0], 0])
            first = len(self.points)
            self.points += [a - side * thick[0], a + side * thick[0], b + side * thick[1], b - side * thick[1]]
            self.faces.append((first, first + 1, first + 2, first + 3))
            self.uvs += [(0, 0)] * 4
            self.tints += [(*tint, 1)] * 4

    def build(self, name, material):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([tuple(point) for point in self.points], [], self.faces)
        mesh.uv_layers.new(name="uv").data.foreach_set("uv", np.array(self.uvs, dtype=np.float32).ravel())
        own = mesh.color_attributes.new("own", "FLOAT_COLOR", "CORNER")
        own.data.foreach_set("color", np.array(self.tints, dtype=np.float32).ravel())
        mesh.shade_smooth()
        mesh.materials.append(material)
        item = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(item)


def turned(vector, angle):
    cos, sin = math.cos(angle), math.sin(angle)
    return np.array([vector[0] * cos - vector[1] * sin, vector[0] * sin + vector[1] * cos, vector[2]])


def own_tint(rng, spread_by):
    """Every leaf has its own light, and a few are already yellow."""
    light = rng.normal(1, spread_by)
    warm = rng.normal(0, 0.07) + (0.18 if rng.random() < 0.06 else 0)
    return np.clip([light * (1 + warm), light * (1 + warm * 0.3), light * (1 - warm)], 0.3, 1.9)


def falls(rng):
    """A leaf's number: the lower, the sooner it is off the tree."""
    return rng.uniform(FIRST_TO_FALL, LAST_TO_FALL)


# Leaves along each side twig, how long a leaf is, how far apart twigs stand, and how wide they open.
TWIGS = {
    "oak": dict(sides=13, leaves=8, length=0.19, reach=0.46, open=1.0, tuft=5, hang=0.0),
    "birch": dict(sides=17, leaves=12, length=0.115, reach=0.47, open=0.9, tuft=3, hang=0.5),
    "hazel": dict(sides=11, leaves=6, length=0.2, reach=0.43, open=1.0, tuft=3, hang=0.1),
}
# As light as it is, not as it is written in a picture: bark is darker than any leaf.
WOOD = (0.05, 0.034, 0.021)
WILLOW_WOOD = (0.085, 0.07, 0.02)


def lay_twig(rng, kind, leaves, wood):
    """A twig from the foot of the tile to its top, in a square one across, hung with leaves."""
    form = TWIGS[kind]
    stem = [np.array([0.03 * math.sin(t * 5 + rng.uniform(0, 1)), -0.49 + 0.8 * t, 0]) for t in np.linspace(0, 1, 9)]
    wood.twig(stem, 0.0075, 0.003, WOOD)

    def hang(foot, along, depth):
        side = rng.choice([-1, 1])
        way = turned(along, side * rng.uniform(0.3, 1.15))
        way = way + np.array([0, -form["hang"] * rng.uniform(0.3, 1.2), rng.uniform(-0.28, 0.28)])
        facing = np.array([rng.normal(0, 0.34), rng.normal(0.12, 0.34), 1.0])
        length = form["length"] * rng.uniform(0.72, 1.12)
        leaves.leaf(
            foot + np.array([0, 0, depth]), way, facing, length, rng.uniform(0.05, 0.4), rng.uniform(0.0, 0.5),
            own_tint(rng, 0.13), falls(rng),
        )

    for index in range(form["sides"]):
        t = 0.1 + 0.86 * index / (form["sides"] - 1)
        foot = stem[min(8, int(t * 8))] * (1 - (t * 8) % 1) + stem[min(8, int(t * 8) + 1)] * ((t * 8) % 1)
        side = -1 if index % 2 else 1
        long = form["reach"] * (0.62 + 0.38 * math.sin(math.pi * min(1, t * 1.15) ** 0.8)) * rng.uniform(0.85, 1.08) * (1.12 - 0.55 * t)
        way = turned(np.array([0, 1.0, 0]), side * -form["open"] * rng.uniform(0.75, 1.15) * (1.05 - 0.4 * t))
        depth = rng.uniform(-0.1, 0.1)
        shoot, here = [foot], foot
        for step in range(5):
            way = way + np.array([0, 0.05 - form["hang"] * 0.12, depth * 0.3])
            here = here + way / np.linalg.norm(way) * long / 5
            shoot.append(here)
        wood.twig(shoot, 0.0045, 0.002, WOOD)
        for leaf in range(form["leaves"]):
            at = 0.6 + 4.3 * leaf / form["leaves"]
            low = int(at)
            hang(shoot[low] + (shoot[low + 1] - shoot[low]) * (at - low), shoot[low + 1] - shoot[low], rng.uniform(-0.03, 0.05))
        for _ in range(form["tuft"]):
            hang(shoot[-1], shoot[-1] - shoot[-2], rng.uniform(-0.02, 0.06))
    for _ in range(form["tuft"] + 3):
        hang(stem[-1], stem[-1] - stem[-2], rng.uniform(0, 0.07))


def lay_willow(rng, leaves, wood):
    """Long shoots hanging side by side; the tile's foot is where they come from, and they hang to its top."""
    for index in range(9):
        x = -0.38 + 0.76 * index / 8 + rng.uniform(-0.03, 0.03)
        start = np.array([x * 0.45, -0.49, rng.uniform(-0.08, 0.08)])
        long = rng.uniform(0.7, 0.9)
        shoot = [start + np.array([(x * 0.6) * t**0.7 + 0.02 * math.sin(t * 7 + index), long * t, 0]) for t in np.linspace(0, 1, 12)]
        wood.twig(shoot, 0.004, 0.0015, WILLOW_WOOD)
        for leaf in range(24):
            at = 0.3 + 10.6 * leaf / 24
            low = int(at)
            foot = shoot[low] + (shoot[low + 1] - shoot[low]) * (at - low)
            way = turned(shoot[low + 1] - shoot[low], (1 if leaf % 2 else -1) * rng.uniform(0.25, 0.75))
            facing = np.array([rng.normal(0, 0.5), rng.normal(0, 0.3), 1.0])
            leaves.leaf(
                foot, way, facing, rng.uniform(0.13, 0.19), rng.uniform(0.02, 0.15), rng.uniform(0, 0.5),
                own_tint(rng, 0.13), falls(rng),
            )


# Where the good twigs lie in Poly Haven's sheet, in shares of it from the left and the top:
# left, right, top, foot, and across where the twig was cut.
FIR_TWIGS = [
    (0.303, 0.647, 0.396, 0.778, 0.483),
    (0.633, 0.961, 0.449, 0.833, 0.789),
    (0.648, 0.942, 0.039, 0.372, 0.808),
    (0.185, 0.432, 0.043, 0.315, 0.305),
]


def fir_twig(leaves, rng, which, foot, way, facing, length, tint, sag=0.0):
    """One photographed twig on a bent sheet, its cut end at the foot."""
    left, right, top, low, cut = FIR_TWIGS[which]
    across = (right - left) / (low - top)
    way = way / np.linalg.norm(way)
    side = np.cross(way, facing)
    side = side / np.linalg.norm(side)
    # The cut end is not in the middle of its picture: the sheet is moved to put it on the foot.
    foot = foot - side * ((cut - left) / (right - left) - 0.5) * length * across
    leaves.leaf(foot, way, facing, length, rng.uniform(-0.1, 0.25), sag, tint, 1, across, (left, 1 - low, right, 1 - top))


def lay_spruce(rng, leaves, wood):
    """The end of a bough from above: a stem, side shoots opposite one another, shorter towards the tip."""
    stem = [np.array([0.02 * math.sin(t * 4 + rng.uniform(0, 1)), -0.49 + 0.62 * t, 0]) for t in np.linspace(0, 1, 9)]
    wood.twig(stem, 0.012, 0.005, WOOD)

    def tint():
        light = rng.normal(1, 0.11)
        return np.clip([light * rng.uniform(0.92, 1.1), light, light * rng.uniform(0.9, 1.05)], 0.4, 1.7)

    for index in range(9):
        t = 0.02 + 0.93 * index / 8
        foot = stem[min(7, int(t * 8))] + (stem[min(8, int(t * 8) + 1)] - stem[min(7, int(t * 8))]) * ((t * 8) % 1)
        for side in (-1, 1):
            way = turned(np.array([0, 1.0, 0]), side * -rng.uniform(0.78, 1.02) * (1.08 - 0.42 * t))
            way = way + np.array([0, 0, rng.uniform(-0.12, 0.12)])
            length = (0.5 - 0.23 * t) * rng.uniform(0.86, 1.1)
            facing = np.array([rng.normal(0, 0.2), rng.normal(0, 0.2), 1.0])
            fir_twig(leaves, rng, rng.integers(0, 4), foot + np.array([0, 0, rng.uniform(-0.04, 0.03)]), way, facing, length, tint(), 0.1)
        # Short shoots on top of the stem, which would show bare otherwise.
        way = turned(np.array([0, 1.0, 0]), rng.uniform(-0.45, 0.45))
        fir_twig(leaves, rng, rng.integers(0, 4), foot + np.array([0, 0, 0.05]), way, np.array([0, 0, 1.0]), 0.27 * rng.uniform(0.8, 1.1), tint())
    for turn in (-0.5, 0, 0.5):
        fir_twig(leaves, rng, rng.integers(0, 4), stem[-1], turned(np.array([0, 1.0, 0]), turn), np.array([0, 0, 1.0]), 0.36, tint())


def light_the_table():
    """Light from all sides, so that leaves shade one another, and a soft sun from over the tip."""
    import mathutils

    world = bpy.context.scene.world
    world.color = (1, 1, 1)
    shade = world.node_tree.nodes.get("Background") if world.node_tree else None
    if shade:
        shade.inputs[0].default_value = (1, 1, 1, 1)
        shade.inputs[1].default_value = 0.75
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.angle = 1.9, 0.35
    lamp = bpy.data.objects.new("sun", sun)
    lamp.rotation_euler = mathutils.Vector((0.25, 0.75, 0.9)).to_track_quat("Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(lamp)


def one_tile(rng, name, materials, wood_material, scratch):
    """One twig laid out, photographed and cleared away again: what it is over its usual colour, and its edge."""
    kind = name.split("-")[0]
    leaves, wood = Sheets(), Sheets()
    if kind == "willow":
        lay_willow(rng, leaves, wood)
    elif kind == "spruce":
        lay_spruce(rng, leaves, wood)
    else:
        lay_twig(rng, kind, leaves, wood)
    leaves.build("leaves", materials[kind])
    wood.build("wood", wood_material)

    hung, bare = bpy.data.objects["leaves"], bpy.data.objects["wood"]

    def photographed(shown, numbers=0):
        for item in (hung, bare):
            item.hide_render = item is not shown
        materials[kind].node_tree.nodes["shows-number"].inputs[0].default_value = numbers
        return halved(photograph((0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1), 1.04, (TILE * 2, TILE * 2), scratch))

    seen, numbers, twigs = photographed(hung), photographed(hung, 1), photographed(bare)[..., 3]
    for item in (hung, bare):
        bpy.data.meshes.remove(item.data)
    alpha = seen[..., 3]
    colour = to_srgb(seen[..., :3] / np.maximum(alpha, 1e-3)[..., None])
    usual = colour[alpha > 0.6].mean(axis=0)
    print(f"{name}: {100 * (alpha > 0.5).mean():.0f}% covered, usual colour {np.round(usual, 3)}")
    # Colours are pulled halfway to grey: the year's colour is laid over them, and a red leaf must not turn green.
    ratio = colour / usual
    grey = ratio @ np.array([0.3, 0.55, 0.15])
    ratio = grey[..., None] + (ratio - grey[..., None]) * 0.6
    rim = np.ones((TILE, TILE), dtype=bool)
    rim[4:-4, 4:-4] = False
    alpha, twigs = np.where(rim, 0, alpha), np.where(rim, 0, twigs)
    red_green = spread(np.clip(ratio * STORED, 0, 1), alpha)[..., :2]
    # The numbers are already multiplied by how much of the point is covered.
    return np.dstack([red_green, twigs, np.minimum(alpha, numbers[..., 0])])


def paint(scans, target, scratch):
    clean_scene(samples=64)
    light_the_table()
    rng = np.random.default_rng(7)
    materials = {}
    for kind in ("oak", "birch", "hazel", "willow"):
        materials[kind] = leafy_material(kind, as_image(kind, paint_leaf(rng, kind)))
    fir = read_picture(f"{scans}/fir_tree_01_twig_diff_2k.png").copy()
    fir[..., 3] = read_picture(f"{scans}/fir_tree_01_twig_alpha_2k.png")[..., 0]
    materials["spruce"] = leafy_material("spruce", as_image("spruce", fir), 0.25)
    wood = leafy_material("wood", as_image("white", np.ones((4, 4, 4), dtype=np.float32)), 0)
    sheet = np.zeros((ROWS * TILE, COLUMNS * TILE, 4), dtype=np.float32)
    for index, name in enumerate(TILES):
        row, column = divmod(index, COLUMNS)
        tile = one_tile(np.random.default_rng(100 + index), name, materials, wood, scratch)
        sheet[row * TILE : (row + 1) * TILE, column * TILE : (column + 1) * TILE] = tile
    # Independent numbers, not a colour: only a lossless file keeps them apart.
    write_webp(np.round(sheet * STEPS) / STEPS, target, 100)


if __name__ == "__main__":
    import sys

    paint(*sys.argv[sys.argv.index("--") + 1 :])
