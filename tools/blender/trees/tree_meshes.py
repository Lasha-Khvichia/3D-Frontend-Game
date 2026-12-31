"""Turns a tree's lines (`skeletons.py`) into what the game draws: wood with bark laid round it, and cards of leaves."""
import math

import bpy
import numpy as np
import skeletons
from skeletons import UP, unit
from tree_forms import BARK_SIZE

# Drawn this far into the ground, so that no root hangs in the air on a slope.
UNDER = 0.8
COLUMNS, ROWS, TILES = 4, 2, ["oak-a", "oak-b", "birch-a", "birch-b", "willow", "hazel", "spruce-a", "spruce-b"]
# Where in its tile a twig begins, and a rim no card shows.
FOOT, RIM = 0.026, 0.006


def grow(name, form):
    rng = np.random.default_rng(form["seed"])
    limbs = {"broadleaf": skeletons.broadleaf, "bush": skeletons.bush, "spruce": skeletons.spruce}[form["kind"]](rng, form)
    print(f"{name}: {len(limbs)} limbs, {max(limb.points[:, 2].max() for limb in limbs):.1f} m to the top twig")
    return limbs


def straighten(limb, slack):
    """Leaves out the points a limb does not bend at."""
    keep = np.zeros(len(limb.points), dtype=bool)
    keep[0] = keep[-1] = True
    waiting = [(0, len(limb.points) - 1)]
    while waiting:
        low, high = waiting.pop()
        if high - low < 2:
            continue
        way = unit(limb.points[high] - limb.points[low])
        between = limb.points[low + 1 : high] - limb.points[low]
        off = np.linalg.norm(between - (between @ way)[:, None] * way, axis=1)
        worst = int(off.argmax())
        if off[worst] > slack + limb.radii[low + 1 + worst] * 0.15:
            keep[low + 1 + worst] = True
            waiting += [(low, low + 1 + worst), (low + 1 + worst, high)]
    return limb.points[keep], limb.radii[keep]


class Wood:
    """Tubes with bark round them, thicker where they leave their parent, in one mesh."""

    def __init__(self, bark):
        self.points, self.faces, self.uvs = [], [], []
        self.wide, self.tall = BARK_SIZE[bark]

    def tube(self, points, radii, sides, shape=None):
        """`shape(z, angle)` swells a ring: the roots of a trunk."""
        along = unit(np.gradient(points, axis=0))
        side = np.cross(along[0], UP if abs(along[0][2]) < 0.9 else np.array([1.0, 0, 0]))
        first, up = len(self.points), 0.0
        repeats = max(1, round(2 * math.pi * radii[0] / self.wide))
        rows = []
        for ring, (point, radius) in enumerate(zip(points, radii)):
            # Carried along from ring to ring, so that the tube does not twist.
            side = unit(side - along[ring] * np.dot(side, along[ring]))
            over = np.cross(along[ring], side)
            if ring:
                step = np.linalg.norm(point - points[ring - 1])
                width = max(0.25, 2 * math.pi * (radius + radii[ring - 1]) / 2 / (self.wide * repeats))
                up += step / (self.tall * width)
            rows.append(up)
            for corner in range(sides):
                angle = 2 * math.pi * corner / sides
                swell = shape(point[2], angle) if shape else 1
                self.points.append(point + (side * math.cos(angle) + over * math.sin(angle)) * radius * swell)
        for ring in range(len(points) - 1):
            for corner in range(sides):
                here, after = first + ring * sides, (corner + 1) % sides
                self.faces.append((here + corner, here + after, here + sides + after, here + sides + corner))
                left, right = corner / sides * repeats, (corner + 1) / sides * repeats
                self.uvs += [(left, rows[ring]), (right, rows[ring]), (right, rows[ring + 1]), (left, rows[ring + 1])]


def roots(rng, radius):
    """How far a trunk spreads at its foot, round it and up it: four to six roots, none alike."""
    lobes = [(rng.uniform(0, 2 * math.pi), rng.uniform(0.5, 1.0)) for _ in range(rng.integers(4, 7))]
    lumps = rng.uniform(0, 6.28, 3)

    def swell(z, angle):
        near = math.exp(-max(z, 0) / (0.55 + radius * 0.9))
        lobe = sum(size * math.exp(-(((angle - at + math.pi) % (2 * math.pi) - math.pi) / 0.36) ** 2) for at, size in lobes)
        lump = 0.05 * math.sin(2 * angle + lumps[0] + z * 1.3) + 0.03 * math.sin(3 * angle + lumps[1] - z * 2.1)
        return 1 + near * 0.28 + near**2.2 * lobe * 0.95 + lump

    return swell


def trunk_rings(points, radii, flared):
    """More rings at the foot of a trunk, where it spreads, and some under the ground."""
    if not flared:
        low = points[0] - UP * 0.25
        return np.vstack([low, points]), np.concatenate([[radii[0]], radii])
    heights = np.concatenate([[-UNDER, -0.25, 0, 0.14, 0.32, 0.6, 1.0, 1.6], points[points[:, 2] > 2.0][:, 2]])
    if len(points) > 1 and heights[-1] < points[-1][2]:
        heights = np.append(heights, points[-1][2])
    inside = np.clip(heights, points[0][2], None)
    path = np.stack([np.interp(inside, points[:, 2], points[:, axis]) for axis in range(3)], axis=1)
    path[:, 2] = heights
    return path, np.interp(inside, points[:, 2], radii)


def wood_mesh(name, limbs, form, close):
    rng = np.random.default_rng(form["seed"] + 50)
    wood = Wood(form["bark"])
    tree = form["kind"] != "bush"
    thinnest = 0.0 if not tree else (0.0045 if close else 0.017)
    slack = 0.02 if close else 0.07
    for limb in limbs:
        thick = limb.radii[0]
        if thick < thinnest:
            continue
        if form["kind"] == "spruce" and limb.depth and not close:
            continue
        end = max(2, int((limb.radii >= thinnest).sum())) if tree else len(limb.points)
        bends = slack if thick > 0.03 else slack * 2.2
        points, radii = straighten(skeletons.Limb(limb.points[:end], limb.radii[:end], limb.depth), bends)
        if limb.depth == 0 and tree:
            points, radii = trunk_rings(points, radii, True)
            sides = (16 if thick > 0.2 else 12) if close else 7
            wood.tube(points, radii, sides, roots(rng, thick))
            continue
        if not tree and limb.depth == 1:
            points, radii = trunk_rings(points, radii, False)
        elif tree and limb.depth:
            # Thicker where it comes out of its parent: the shoulder that hides the joint.
            gone = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
            radii = radii * (1 + 0.55 * np.exp(-gone / (4 * thick)))
        if close:
            sides = 9 if thick > 0.12 else 7 if thick > 0.06 else 5 if thick > 0.025 else 3
        else:
            sides = 5 if thick > 0.1 else 3
        wood.tube(points, radii, sides)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(point) for point in wood.points], [], wood.faces)
    mesh.uv_layers.new(name="uv").data.foreach_set("uv", np.array(wood.uvs, dtype=np.float32).ravel())
    mesh.shade_smooth()
    return mesh


class Cards:
    """Where each cluster of leaves hangs: its foot, the way its twig points, the way it faces, and its tile."""

    def __init__(self):
        self.foot, self.along, self.facing, self.size, self.tile, self.flip = [], [], [], [], [], []

    def add(self, foot, along, facing, size, tile, flip):
        along = unit(along)
        facing = unit(facing - along * np.dot(facing, along))
        for into, value in zip(
            (self.foot, self.along, self.facing, self.size, self.tile, self.flip),
            (foot, along, facing, size, tile, flip),
        ):
            into.append(value)

    def shuffled(self, rng):
        """In no order, so that any first part of them is spread over the whole crown."""
        order = rng.permutation(len(self.foot))
        for name in ("foot", "along", "facing", "size", "tile", "flip"):
            setattr(self, name, np.array(getattr(self, name))[order])
        return self


def crown_cards(limbs, form):
    rng = np.random.default_rng(form["seed"] + 90)
    cards = Cards()
    tiles = [TILES.index(tile) for tile in form["tiles"]]
    middle = np.mean([limb.points[-1] for limb in limbs], axis=0)

    def hang(foot, along, facing, size):
        cards.add(foot, along, facing, size, rng.choice(tiles), rng.random() < 0.5)

    if form["kind"] == "spruce":
        boughs = [limb for limb in limbs if limb.depth]
        lengths = np.array([np.linalg.norm(limb.points[-1] - limb.points[0]) for limb in boughs])
        # Two rows down every bough and one on its tip, as many as its length earns.
        per_metre = form["cards"] / lengths.sum()
        for limb, long in zip(boughs, lengths):
            count = max(2, round(long * per_metre))
            for index in range(count):
                share = 1 - (index + rng.uniform(0.2, 0.8)) / count * 0.92
                at = share * (len(limb.points) - 1)
                low = min(int(at), len(limb.points) - 2)
                foot = limb.points[low] + (limb.points[low + 1] - limb.points[low]) * (at - low)
                way = unit(limb.points[low + 1] - limb.points[low])
                side = unit(np.cross(way, UP)) * (1 if index % 2 else -1)
                last = index == 0
                open_by = 0.1 if last else rng.uniform(0.45, 0.95)
                size = form["card"] * (0.62 + 0.38 * min(1, long / 2)) * rng.uniform(0.75, 1.1) * (0.85 if last else 1)
                along = way * math.cos(open_by) + side * math.sin(open_by) - UP * rng.uniform(0.02, 0.4)
                # Like the two sides of a roof, so that a bough is seen from the side as well.
                hang(foot - along * size * 0.12, along, UP + side * rng.uniform(0.1, 0.9), size)
        for turn in range(4):
            tip = limbs[0].points[-1] - UP * 0.55
            hang(tip, UP + rng.normal(size=3) * 0.08, np.array([math.cos(turn * 0.8), math.sin(turn * 0.8), 0]), form["card"] * 0.62)
        return cards.shuffled(rng)

    # Every thin end carries leaves, and the thin wood behind it does here and there.
    places = []
    for limb in limbs:
        for index in range(1, len(limb.points)):
            thick = limb.radii[index]
            last = index == len(limb.points) - 1
            if thick > (0.05 if form["kind"] != "bush" else 0.02) and not last:
                continue
            way = unit(limb.points[index] - limb.points[index - 1])
            weight = 3.0 if last else 0.35 + 0.65 * math.exp(-thick / 0.012)
            places.append((limb.points[index], way, weight))
    weights = np.array([weight for *_, weight in places])
    # The first round goes to each place once; what is left over goes where the weight is.
    wanted = round(form["cards"] * 2 / (1 + form.get("curtain", 1)))
    chosen = rng.choice(len(places), size=wanted, p=weights / weights.sum(), replace=len(places) < wanted)
    drop = form.get("hang", 0.0)
    narrow_reach = 0.8
    for index in chosen:
        point, way, _ = places[index]
        out = unit(point - np.array([middle[0], middle[1], middle[2] * 0.8]))
        stray = unit(rng.normal(size=3))
        size = form["card"] * rng.uniform(0.78, 1.15)
        along = way * 0.7 + out * 0.45 + stray * form["turned"] - UP * drop * rng.uniform(0.5, 1.2)
        facing = out * 0.8 + unit(rng.normal(size=3)) * 0.9 + UP * 0.35
        foot = point + stray * 0.12 - unit(along) * size * 0.1
        hang(foot, along, facing, size)
        # A willow's shoots are longer than one card: the next hangs from where the last one ends.
        for link in range(rng.integers(0, form.get("curtain", 1))):
            foot = foot + unit(along) * size * 0.72
            if foot[2] < size * narrow_reach + 0.7:
                break
            along = unit(along) + rng.normal(size=3) * 0.1 - UP * 0.5
            hang(foot, along, facing + rng.normal(size=3) * 0.3, size)
    return cards.shuffled(rng)


# Rays a point's daylight is judged by: most of them from above.
SKY = unit(np.array([(math.cos(a) * r, math.sin(a) * r, z) for z, r, n in ((1, 0, 1), (0.75, 0.66, 5), (0.25, 0.97, 7)) for a in (np.arange(n) * 2 * math.pi / n)]))


def daylight(points, cards):
    """From 0 to 1, how much sky a point in the crown sees past the leaves: dark in its heart, light on its skin."""
    middles = cards.foot + cards.along * cards.size[:, None] * 0.5
    area = 0.33 * cards.size**2
    wide = cards.size * 0.5
    total = np.zeros(len(points))
    for ray in SKY:
        gap = middles[None] - points[:, None]
        ahead = gap @ ray
        off = np.linalg.norm(gap - ahead[..., None] * ray, axis=2)
        hides = np.clip(ahead / (wide * 1.2), 0, 1) * np.exp(-((off / wide) ** 2)) * area / (wide**2 * math.pi)
        total += np.exp(-hides.sum(axis=1) * 0.75)
    return total / len(SKY)


def as_light(sky):
    """A crown's own shade as the leaves show it: never black, for light comes through leaves too."""
    return np.clip(0.34 + 0.78 * sky**0.7, 0, 1.1) / 1.1


def leaf_mesh(name, cards, count, scale, form):
    """The first `count` cards, `scale` times their size: two triangles each."""
    count = min(count, len(cards.foot))
    foot, along, facing = cards.foot[:count], cards.along[:count], cards.facing[:count]
    size = cards.size[:count] * scale
    side = np.cross(along, facing)
    corners = np.empty((count, 4, 3))
    uvs = np.empty((count, 4, 2))
    narrow = 0.72 if form["bark"] == "willow" else 1.0
    for corner, (across, up) in enumerate(((-0.5, 0), (0.5, 0), (0.5, 1), (-0.5, 1))):
        reach = (up - FOOT) * size
        corners[:, corner] = foot + along * reach[:, None] + side * (across * size * narrow)[:, None]
        u = np.where(cards.flip[:count], 0.5 - across, 0.5 + across)
        u, v = RIM + u * (1 - 2 * RIM), RIM + up * (1 - 2 * RIM)
        uvs[:, corner, 0] = (cards.tile[:count] % COLUMNS + u) / COLUMNS
        uvs[:, corner, 1] = 1 - (cards.tile[:count] // COLUMNS + 1 - v) / ROWS
    points = corners.reshape(-1, 3)
    # Lit as one round thing with lumps in it: the normal looks out of the crown, and a little the card's own way.
    low, high = points[:, 2].min(), points[:, 2].max()
    heart = np.array([0, 0, low + (high - low) * 0.42])
    reach = np.array([1, 1, 0.75]) if form["kind"] != "spruce" else np.array([1, 1, 0.28])
    out = unit((points - heart) * reach)
    own = np.repeat(facing, 4, axis=0)
    own *= np.sign(np.einsum("ij,ij->i", own, out))[:, None]
    normals = unit(out * 0.62 + own * 0.38)
    normals = unit(normals * np.array([1, 1, 0.62]) + UP * 0.38)
    # Wound to be seen from the side that looks out: snow lies on the side that is drawn.
    faces, order = [], []
    for card in range(count):
        first = card * 4
        outward = np.dot(facing[card], out[first : first + 4].mean(axis=0)) > 0
        face = (first, first + 1, first + 2, first + 3) if not outward else (first + 3, first + 2, first + 1, first)
        faces.append(face)
        order += face
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(point) for point in points], [], faces)
    mesh.uv_layers.new(name="uv").data.foreach_set("uv", uvs.reshape(-1, 2)[order].astype(np.float32).ravel())
    mesh.shade_smooth()
    mesh.normals_split_custom_set([tuple(normal) for normal in normals[order]])
    return mesh


def shade(mesh, cards, wood):
    """Writes each point's daylight into the mesh's colour, where the game multiplies by it."""
    points = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", points)
    light = as_light(daylight(points.reshape(-1, 3), cards))
    if wood:
        # Damp and dark at the foot, where the grass keeps the sun off.
        light *= np.clip(0.72 + 0.35 * points[2::3], 0.72, 1)
    own = mesh.color_attributes.new("light", "FLOAT_COLOR", "POINT")
    own.data.foreach_set("color", np.stack([light, light, light, np.ones_like(light)], axis=1).astype(np.float32).ravel())
    mesh.color_attributes.active_color = own


def tree_meshes(name, form):
    """The four meshes of one tree, by the names the game looks for, and its cards."""
    limbs = grow(name, form)
    cards = crown_cards(limbs, form)
    made = {}
    for level, close, share in (("close", True, 1.0), ("mid", False, 0.42)):
        wood = wood_mesh(f"{name}-{level}-wood", limbs, form, close)
        leaves = leaf_mesh(f"{name}-{level}-leaves", cards, round(len(cards.foot) * share), 1 if close else 1.42, form)
        shade(wood, cards, True)
        shade(leaves, cards, False)
        made[level] = (wood, leaves)
        for mesh in (wood, leaves):
            mesh.calc_loop_triangles()
            print(f"  {mesh.name}: {len(mesh.loop_triangles)} triangles")
    return limbs, cards, made
