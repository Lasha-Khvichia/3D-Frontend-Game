"""Builds the crops of the fields, inside Blender.

Run headless from the repository root:

    D:/Blender/blender.exe --background --factory-startup \
        --python tools/blender/build_crops.py

It writes into public/models/:

- crops.glb: one square metre of each crop at each stage, geometry only. A mesh
  is called `<model>-<level>`; the game reads both from `cropModels.ts`.
- crops-colour.webp: one small picture all of them wear, a strip for each part.

Every leaf, stem and ear is a ribbon or two, never a cut-out picture: nothing
here is see-through, so a field costs no sorting and does not flicker. Grain is
painted without its colour. The game multiplies the green in, and turns it to
gold as the field ripens.

The rows stand in the four furrows of `createSoilTile.ts`, 25 cm apart.
"""
import math
import os
import sys

import bpy
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from bake_model import Builder, clean_scene, export_levels, write_webp  # noqa: E402

SIZE = 256
# Each strip of the picture: its first and last column. Tips are at the top.
STRIPS = {
    "blade": (2, 30),
    "stem": (36, 46),
    "ear": (52, 78),
    "awn": (84, 90),
    "row": (96, 150),
    "leaf": (156, 200),
    "root": (206, 230),
    "seed": (236, 252),
}
TOP, BOTTOM = 3, 252
ROWS = (-0.375, -0.125, 0.125, 0.375)
UP = np.array((0.0, 0.0, 1.0))

random = np.random.default_rng(1851)


def uv(strip, across, along):
    """`across` and `along` run 0 to 1; `along` is 1 at the tip."""
    left, right = STRIPS[strip]
    column, row = left + (right - left) * across, BOTTOM + (TOP - BOTTOM) * along
    return (column / SIZE, 1 - row / SIZE)


def lit(facing):
    """Mostly up, a little outward: a field is lit from above, like the grass, from either side."""
    normal = UP * 0.86 + np.asarray(facing, dtype=float) * 0.5
    return tuple(normal / np.linalg.norm(normal))


def ribbon(shape, spine, widths, yaw, strip, along=(0.0, 1.0), across=(0.0, 1.0)):
    """A flat strip down a line of points. A width of 0 at the end closes it to a tip."""
    side = np.array((math.cos(yaw), math.sin(yaw), 0.0))
    normal = lit((-math.sin(yaw), math.cos(yaw), 0.0))
    steps = len(spine) - 1

    def corner(i, hand):
        point = np.asarray(spine[i], dtype=float) + side * widths[i] * 0.5 * hand
        u = across[0] + (across[1] - across[0]) * (hand + 1) / 2
        return (tuple(point), normal, uv(strip, u, along[0] + (along[1] - along[0]) * i / steps))

    for i in range(steps):
        if widths[i + 1] == 0:
            middle = (tuple(map(float, spine[i + 1])), normal, uv(strip, sum(across) / 2, along[1]))
            shape.face([corner(i, -1), corner(i, 1), middle])
        else:
            shape.face([corner(i, -1), corner(i, 1), corner(i + 1, 1), corner(i + 1, -1)])


def arching(foot, yaw, length, rise, steps):
    """A leaf's line: up out of the stem, over, and down by its own weight."""
    out = np.array((math.cos(yaw), math.sin(yaw), 0.0))
    points, point, tilt = [np.asarray(foot, dtype=float)], np.asarray(foot, dtype=float), rise
    for _ in range(steps):
        point = point + (out * math.cos(tilt) + UP * math.sin(tilt)) * length / steps
        points.append(point)
        tilt -= (rise + 0.5) / steps
    return points


def leaf(shape, foot, yaw, length, width, rise, steps, strip="blade"):
    widths = [width * 0.55] + [width * (1 - (i / steps) ** 2.2) for i in range(1, steps)] + [0]
    ribbon(shape, arching(foot, yaw, length, rise, steps), widths, yaw + math.pi / 2, strip)


def stems_in(rows, along, jitter=0.03):
    """Where the plants of a square stand: down its furrows, never quite in line."""
    for x in rows:
        for k in range(along):
            z = (k + 0.5) / along - 0.5
            yield x + random.uniform(-jitter, jitter), z + random.uniform(-0.4, 0.4) / along


def seed(name):
    """Grain lying in the furrows, seen only by whoever has just sown it."""
    shape = Builder()
    for x, y in stems_in(ROWS, 9, 0.045):
        turn, long, thick = random.uniform(0, math.pi), 0.0075, 0.0032
        run, side = np.array((math.cos(turn), math.sin(turn), 0)), np.array((-math.sin(turn), math.cos(turn), 0))
        middle = np.array((x, y, 0.004))
        ring = [middle + run * long, middle + side * thick, middle - run * long, middle - side * thick]
        for a, b in zip(ring, ring[1:] + ring[:1]):
            top = (tuple(middle + UP * thick * 1.4), lit((0, 0, 0)), uv("seed", 0.5, 0.8))
            shape.face([(tuple(a), lit(a - middle), uv("seed", 0.2, 0.3)), (tuple(b), lit(b - middle), uv("seed", 0.8, 0.3)), top])
    return shape.build(name)


def sprout(name, along, blades, wide):
    """A row of green needles a hand high."""
    shape = Builder()
    for x, y in stems_in(ROWS, along, 0.018):
        for _ in range(blades):
            leaf(shape, (x, y, -0.02), random.uniform(0, math.tau), random.uniform(0.09, 0.16), 0.011 * wide, random.uniform(1.15, 1.45), 2)
    return shape.build(name)


def leafy(name, along, blades, steps, wide):
    """Tillered grain before it shoots: tufts of long arching blades, knee high."""
    shape = Builder()
    for x, y in stems_in(ROWS, along):
        turn = random.uniform(0, math.tau)
        for blade in range(blades):
            yaw = turn + blade * 2.4 + random.uniform(-0.3, 0.3)
            leaf(shape, (x, y, -0.02), yaw, random.uniform(0.3, 0.54), 0.02 * wide, random.uniform(1.1, 1.45), steps)
    return shape.build(name)


def ear(shape, foot, yaw, long, wide, nod, awns, awn_long, detail):
    """An ear on the end of its stem. `nod` is how far over it hangs, in radians."""
    out = np.array((math.cos(yaw), math.sin(yaw), 0.0))
    steps, tilt, spine, point = detail, math.pi / 2, [np.asarray(foot, dtype=float)], np.asarray(foot, dtype=float)
    for step in range(steps):
        tilt -= nod / steps
        point = point + (out * math.cos(tilt) + UP * math.sin(tilt)) * long / steps
        spine.append(point)
    widths = [wide * share for share in ((0.6, 1, 0.85, 0) if steps == 3 else (0.75, 0.9, 0))][: steps + 1]
    ribbon(shape, spine, widths, yaw + math.pi / 2, "ear")
    if detail == 3:
        ribbon(shape, spine, [w * 0.8 for w in widths], yaw, "ear")
    ahead = out * math.cos(tilt) + UP * math.sin(tilt)
    for k in range(awns):
        share = (k + 0.6) / awns
        root = spine[0] + (spine[-1] - spine[0]) * share
        spread = np.array((math.cos(yaw + math.pi / 2), math.sin(yaw + math.pi / 2), 0)) * (0.34 if k % 2 else -0.34)
        lean = spread + out * random.uniform(-0.18, 0.18)
        tip = root + (ahead + lean) / np.linalg.norm(ahead + lean) * awn_long * random.uniform(0.85, 1.1)
        width = 0.0045 if detail == 3 else 0.024
        ribbon(shape, [root, tip], [width, 0], yaw + math.pi / 2 + k, "awn")


def tuft(shape, x, y, tall, wide):
    """What stands between the stems one can pick out: a few more, painted on one narrow strip.

    A real square of grain holds three hundred stems. Two dozen strips like this
    behind forty real ones give it that body for a tenth of the triangles.
    """
    lean, yaw = random.uniform(-0.05, 0.05, 2), random.uniform(0, math.pi)
    top = tall * random.uniform(0.74, 0.95)
    spine = [(x, y, -0.03), (x + lean[0] * 0.4, y + lean[1] * 0.4, top * 0.55), (x + lean[0], y + lean[1], top)]
    start = random.uniform(0, 0.75)
    ribbon(shape, spine, [wide * 0.8, wide, wide * 0.35], yaw, "row", across=(start, start + 0.25))


def grain(name, along, tall, look, nod, detail):
    """A square of standing grain in ear. `detail` is 3 close to, 2 further off."""
    shape, close = Builder(), detail == 3
    thick = 0.007 if close else 0.016
    for x, y in stems_in(ROWS, 6):
        tuft(shape, x, y, tall, 0.06 if close else 0.13)
    for x, y in stems_in(ROWS, along, 0.045):
        height, yaw, lean = tall * random.uniform(0.86, 1.08), random.uniform(0, math.tau), random.uniform(0.02, 0.09)
        out = np.array((math.cos(yaw), math.sin(yaw), 0.0))
        steps = 2 if close else 1
        spine = [np.array((x, y, -0.03)) + UP * (height + 0.03) * i / steps + out * height * lean * (i / steps) ** 2 for i in range(steps + 1)]
        ribbon(shape, spine, [thick] * (steps + 1), random.uniform(0, math.pi), "stem")
        for k in range(2 if close else 0):
            foot = np.array((x, y, 0)) + UP * height * random.uniform(0.3, 0.72) + out * height * lean * 0.25
            leaf(shape, foot, random.uniform(0, math.tau), height * random.uniform(0.22, 0.32), 0.016, random.uniform(0.8, 1.3), 3)
        fat = 1 if close else 1.8
        awns = look["awns"] if close else 1
        ear(shape, spine[-1], yaw, look["long"], look["wide"] * fat, nod * random.uniform(0.75, 1.2), awns, look["awn"], detail)
    return shape.build(name)


def far_rows(name, tall, crossed=2):
    """Beyond thirty metres a row is one ragged strip with the stalks painted on it."""
    shape = Builder()
    lines = [((x, -0.5), (x, 0.5)) for x in ROWS] + [((-0.5, z), (0.5, z)) for z in (-0.25, 0.25)][:crossed]
    for (ax, ay), (bx, by) in lines:
        normal, tops = lit((by - ay, ax - bx, 0)), [tall * random.uniform(0.84, 1.04) for _ in range(6)]
        for k in range(5):
            corners = []
            for i, high in ((k, False), (k + 1, False), (k + 1, True), (k, True)):
                share = i / 5
                z = tops[i] if high else -0.03
                corners.append(((ax + (bx - ax) * share, ay + (by - ay) * share, z), normal, uv("row", share, 1.0 if high else 0.0)))
            shape.face(corners)
    return shape.build(name)


def turnip_leaf(shape, foot, yaw, long, wide, rise, steps):
    """A bare stalk that broadens into one long, wavy leaf."""
    spine = arching(foot, yaw, long, rise, steps)
    broad = [0.1, 0.16, 0.75, 1, 0.8, 0] if steps == 5 else [0.12, 0.8, 0.9, 0]
    ribbon(shape, spine, [wide * share for share in broad], yaw + math.pi / 2, "leaf")


def turnips(name, leaves, long, wide, root, steps, sides):
    """Four plants to a square: a rosette of leaves and, once ripe, the purple shoulder of the root."""
    shape = Builder()
    for x, y in ((-0.25, -0.25), (0.25, -0.25), (-0.25, 0.25), (0.25, 0.25)):
        x, y, turn = x + random.uniform(-0.03, 0.03), y + random.uniform(-0.03, 0.03), random.uniform(0, math.tau)
        size = random.uniform(0.88, 1.12)
        for k in range(leaves):
            yaw = turn + k * 2.4
            rise = random.uniform(0.75, 1.0) + 0.35 * (k / leaves)
            foot = (x + math.cos(yaw) * 0.008, y + math.sin(yaw) * 0.008, root * size * 0.72 - 0.01)
            turnip_leaf(shape, foot, yaw, long * size * random.uniform(0.85, 1.1), wide * size, rise, steps)
        if root and sides:
            shoulder(shape, (x, y), root * size, sides)
    return shape.build(name)


def shoulder(shape, at, radius, sides):
    """The top half of a root, sitting half out of the soil."""
    rings = [(1.0, -0.35), (1.02, 0.1), (0.78, 0.55), (0.25, 0.78)]
    for (low, low_z), (high, high_z) in zip(rings, rings[1:]):
        for k in range(sides):
            corners = []
            for r, z, j in ((low, low_z, k), (low, low_z, k + 1), (high, high_z, k + 1), (high, high_z, k)):
                angle = math.tau * j / sides
                away = np.array((math.cos(angle), math.sin(angle), 0.0))
                point = np.array((*at, 0.0)) + away * r * radius + UP * z * radius
                normal = away * r + UP * max(z, 0) * 1.4
                corners.append((tuple(point), tuple(normal / np.linalg.norm(normal)), uv("root", j / sides, (z + 0.35) / 1.13)))
            shape.face(corners)


def paint():
    """The picture: light and dark for grain, which the game colours, and real colours for turnips."""
    picture = np.full((SIZE, SIZE, 3), 0.7, dtype=np.float32)
    along = np.clip((BOTTOM - np.arange(SIZE)) / (BOTTOM - TOP), 0, 1)[:, None]
    noise = random.uniform(-1, 1, (SIZE, SIZE))

    def strip(name, bleed=2):
        left, right = STRIPS[name]
        columns = np.arange(max(0, left - bleed), min(SIZE, right + bleed + 1))
        return columns, np.clip((columns - left) / (right - left), 0, 1)[None, :]

    def lay(columns, shade, colour=(1, 1, 1)):
        picture[:, columns] = np.clip(shade[..., None] * np.array(colour, dtype=np.float32), 0, 1)

    columns, across = strip("blade")
    rib = 1 - 0.3 * np.exp(-(((across - 0.5) / 0.07) ** 2)) + 0.05 * np.sin(across * 60)
    lay(columns, (0.55 + 0.42 * along**0.6) * rib + noise[:, columns] * 0.03, (1.0, 1.0, 0.94))
    columns, across = strip("stem")
    joints = sum(np.exp(-(((along - at) / 0.012) ** 2)) for at in (0.18, 0.42, 0.7))
    lay(columns, (0.5 + 0.45 * along**0.7) * (1 - 0.3 * joints) * (0.8 + 0.2 * np.sin(across * math.pi)), (1.0, 0.98, 0.9))
    columns, across = strip("ear")
    chevron = np.abs(((along * 9 + np.abs(across - 0.5) * 1.6) % 1) - 0.5) * 2
    lay(columns, 0.7 + 0.3 * chevron - 0.3 * np.exp(-(((across - 0.5) / 0.05) ** 2)), (1.0, 0.97, 0.86))
    columns, across = strip("awn")
    lay(columns, np.broadcast_to(0.8 + 0.2 * along, (SIZE, len(columns))), (1.0, 0.98, 0.88))
    columns, across = strip("row")
    stalk = 0.55 + 0.45 * np.abs(np.sin(across * math.pi * 7 + 0.5 * np.sin(along * 9)))
    lay(columns, (0.34 + 0.62 * along**0.8) * (0.55 + 0.45 * stalk) + noise[:, columns] * 0.05, (1.0, 0.99, 0.9))
    columns, across = strip("leaf")
    side = np.abs(across - 0.5) * 2
    veins = 0.12 * np.exp(-((((along * 11 - side * 1.7) % 1 - 0.5) / 0.09) ** 2)) * (along > 0.22)
    stalked = np.clip(np.exp(-((side / 0.13) ** 2)) + (along < 0.24), 0, 1)[..., None]
    green = (0.72 + 0.28 * along + noise[:, columns] * 0.05 + veins)[..., None] * np.array((0.27, 0.43, 0.15))
    picture[:, columns] = np.clip(green * (1 - stalked * 0.8) + stalked * 0.8 * np.array((0.62, 0.7, 0.42)), 0, 1)
    columns, across = strip("root")
    purple = np.clip((along - 0.3) / 0.22, 0, 1)[..., None]
    skin = np.array((0.88, 0.84, 0.76)) * (1 - purple) + np.array((0.5, 0.17, 0.34)) * purple
    picture[:, columns] = np.clip(skin * (0.9 + 0.1 * np.sin(along * 40))[..., None] + noise[:, columns, None] * 0.03, 0, 1)
    columns, across = strip("seed")
    lay(columns, np.broadcast_to(0.7 + 0.3 * along, (SIZE, len(columns))), (0.92, 0.74, 0.44))
    return picture


BARLEY = {"long": 0.1, "wide": 0.026, "awns": 6, "awn": 0.14}
RYE = {"long": 0.14, "wide": 0.02, "awns": 6, "awn": 0.05}


def main():
    clean_scene()
    out = os.path.join(os.getcwd(), "public", "models")
    os.makedirs(out, exist_ok=True)
    write_webp(paint(), os.path.join(out, "crops-colour.webp"), 92)
    models = [
        seed("seed-near"),
        sprout("sprout-near", 10, 4, 1.0),
        sprout("sprout-mid", 6, 2, 2.0),
        leafy("leafy-near", 9, 5, 3, 1.0),
        leafy("leafy-mid", 5, 3, 2, 2.0),
        far_rows("leafy-far", 0.36),
        turnips("turnip-sprout-near", 4, 0.09, 0.03, 0, 3, 0),
        turnips("turnip-leafy-near", 8, 0.24, 0.075, 0, 5, 0),
        turnips("turnip-leafy-mid", 5, 0.24, 0.095, 0, 3, 0),
        turnips("turnip-ripe-near", 11, 0.38, 0.11, 0.062, 5, 12),
        turnips("turnip-ripe-mid", 6, 0.38, 0.15, 0.062, 3, 6),
    ]
    for crop, tall, look, nods in (("barley", 0.78, BARLEY, (0.35, 2.0)), ("rye", 1.3, RYE, (0.3, 1.1))):
        for stage, nod in zip(("ear", "ripe"), nods):
            models += [
                grain(f"{crop}-{stage}-near", 11, tall, look, nod, 3),
                grain(f"{crop}-{stage}-mid", 5, tall, look, nod, 2),
                far_rows(f"{crop}-{stage}-far", tall + look["long"] * (1 if stage == "ear" else 0.4)),
            ]
    export_levels(models, os.path.join(out, "crops.glb"))


main()
