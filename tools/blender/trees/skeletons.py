"""Grows the wood of a tree as lines with a thickness: no mesh yet.

Broad-leaved trees grow the way real ones do: buds reach for free light inside
the shape of a crown, and each spot of light goes to the bud nearest it. That
gives limbs that divide, bend and leave gaps, which no rule of "three branches
at every fork" does. A spruce is a mast with whorls of boughs, so it is laid
out by rule instead.

Everything is in metres, Z up, with the foot of the tree at the origin.
"""
import math

import numpy as np

UP = np.array([0.0, 0.0, 1.0])
# Metres of thickness for each metre of limb still to come.
CARRIES = 0.013


class Limb:
    """One run of wood from where it leaves its parent to its tip."""

    def __init__(self, points, radii, depth):
        self.points = np.asarray(points, dtype=float)
        self.radii = np.asarray(radii, dtype=float)
        self.depth = depth


def unit(vector):
    length = np.linalg.norm(vector, axis=-1, keepdims=True)
    return vector / np.maximum(length, 1e-9)


def light_spots(rng, blobs, count):
    """Spots of light in a crown made of round masses, thicker towards their skins."""
    volumes = np.array([radius**3 for _, radius in blobs])
    pick = rng.choice(len(blobs), size=count, p=volumes / volumes.sum())
    centres = np.array([centre for centre, _ in blobs])[pick]
    radii = np.array([radius for _, radius in blobs])[pick]
    out = unit(rng.normal(size=(count, 3)))
    return centres + out * (radii * rng.random(count) ** 0.22)[:, None]


def crown_masses(rng, form):
    """Round masses of leaves over a crown's skin, and a few in its heart: what gives it lumps and gaps.

    `foot_wide` and `top_wide` are how wide the crown is at its lowest leaves
    and near its top, as shares of its reach; `widest_at` is where it is widest.
    """
    bare_to, reach, masses = form["bare_to"], form["reach"], form["masses"]
    tall = form["height"] - bare_to

    def width(share):
        at, low, high = form["widest_at"], form["foot_wide"], form["top_wide"]
        if share < at:
            return low + (1 - low) * math.sin(math.pi / 2 * share / at)
        return high + (1 - high) * math.cos(math.pi / 2 * (share - at) / (1 - at)) ** 0.8

    blobs, phase = [], rng.uniform(0, 6.28)
    for index in range(masses):
        share = (index + 0.5) / masses
        turn = phase + index * 2.399963 + rng.uniform(-0.35, 0.35)
        size = reach * form["lump"] * rng.uniform(0.85, 1.15)
        out = max(0.0, reach * width(share) * rng.uniform(0.9, 1.06) - size)
        z = bare_to + size * 0.7 + (tall - size * 1.55) * share
        blobs.append((np.array([math.cos(turn) * out, math.sin(turn) * out, z]), size))
    for share in (0.35, 0.6, 0.85):
        blobs.append((np.array([0, 0, bare_to + tall * share]), reach * form["lump"]))
    return blobs


def reach_for_light(rng, trunk, spots, bare_to, step, sees, kill, lift, most=6000):
    """Space colonisation: each spot pulls the nearest wood, and is used up when wood arrives."""
    nodes = [np.asarray(point, dtype=float) for point in trunk]
    parent = [-1] + list(range(len(trunk) - 1))
    spots = np.asarray(spots)
    nearest = np.full(len(spots), -1)
    away = np.full(len(spots), np.inf)

    def look(first):
        for index in range(first, len(nodes)):
            if nodes[index][2] < bare_to:
                continue
            distance = np.linalg.norm(spots - nodes[index], axis=1)
            closer = distance < away
            away[closer] = distance[closer]
            nearest[closer] = index

    look(0)
    grown = {}
    while len(nodes) < most and len(spots):
        pulling = away < sees
        if not pulling.any():
            break
        first = len(nodes)
        for index in np.unique(nearest[pulling]):
            mine = spots[pulling & (nearest == index)]
            pull = unit(mine - nodes[index]).sum(axis=0) / len(mine)
            along = unit(nodes[index] - nodes[parent[index]]) if parent[index] >= 0 else UP
            way = unit(pull + along * 0.35 + UP * lift + rng.normal(size=3) * 0.16)
            # A bud that has grown this way already is stuck between two spots.
            if any(np.dot(way, done) > 0.94 for done in grown.get(index, [])):
                continue
            grown.setdefault(index, []).append(way)
            nodes.append(nodes[index] + way * step)
            parent.append(int(index))
        if len(nodes) == first:
            break
        look(first)
        keep = away > kill
        spots, nearest, away = spots[keep], nearest[keep], away[keep]
    return np.array(nodes), np.array(parent)


def thicknesses(parent, trunk_radius, tip):
    """As thick as what it feeds: a limb's area is its branches' together, near enough."""
    order = range(len(parent) - 1, 0, -1)

    def base(power):
        fed = np.zeros(len(parent))
        for index in order:
            if fed[index] == 0:
                fed[index] = tip**power
            fed[parent[index]] += fed[index]
        return fed ** (1 / power)

    low, high = 1.05, 6.0
    for _ in range(40):
        power = (low + high) / 2
        if base(power)[0] > trunk_radius:
            low = power
        else:
            high = power
    return base(power)


def into_limbs(nodes, parent, radii, smooth=2):
    """Cuts the net into runs: at a fork the thickest goes on, and the others are limbs of their own."""
    children = [[] for _ in parent]
    for index, up in enumerate(parent):
        if up >= 0:
            children[up].append(index)
    nodes = nodes.copy()
    runs, waiting = [], [(None, 0, 0)]
    while waiting:
        fork, start, depth = waiting.pop()
        run = [start]
        while children[run[-1]]:
            ways = sorted(children[run[-1]], key=lambda child: -radii[child])
            for other in ways[1:]:
                waiting.append((run[-1], other, depth + 1))
            run.append(ways[0])
        runs.append((fork, run, depth))
    for _ in range(smooth):
        moved = nodes.copy()
        for fork, run, _ in runs:
            whole = ([fork] if fork is not None else []) + run
            for before, here, after in zip(whole, whole[1:], whole[2:]):
                moved[here] = nodes[here] * 0.5 + (nodes[before] + nodes[after]) * 0.25
        nodes = moved
    limbs = []
    for fork, run, depth in runs:
        points, thick = nodes[run], radii[run].copy()
        if fork is not None:
            points = np.vstack([nodes[fork], points])
            thick = np.concatenate([[thick[0]], thick])
            # A limb has to carry its own length, however few twigs it feeds, and is never thicker than its parent.
            gone = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
            thick = np.minimum(np.maximum(thick, thick[-1] + (gone[-1] - gone) * CARRIES), radii[fork] * 0.72)
        if len(points) > 1:
            limbs.append(Limb(points, thick, depth))
    return limbs


def leaning_trunk(rng, height, crook, step=0.3):
    """A trunk's line: it leaves the ground upright and wanders by `crook` metres on the way up."""
    heights = np.arange(0, height + step, step)
    phase = rng.uniform(0, 6.28, 4)
    share = heights / height
    x = crook * share * (np.sin(share * 4.1 + phase[0]) * 0.7 + np.sin(share * 9.3 + phase[1]) * 0.3)
    y = crook * share * (np.sin(share * 3.7 + phase[2]) * 0.7 + np.sin(share * 8.1 + phase[3]) * 0.3)
    return np.stack([x - x[0], y - y[0], heights], axis=1)


def broadleaf(rng, form):
    """An oak, a birch or a willow, by the numbers of its form."""
    crown = crown_masses(rng, form)
    trunk = leaning_trunk(rng, form["leader"] * form["height"], form["crook"], form["step"])
    spots = light_spots(rng, crown, form["spots"])
    nodes, parent = reach_for_light(
        rng, trunk, spots, form["bare_to"] * 0.86, form["step"], form["sees"], form["kill"], form["lift"]
    )
    radii = thicknesses(parent, form["trunk_radius"], form["tip"])
    return into_limbs(nodes, parent, radii)


def bush(rng, form):
    """A hazel: many thin stems out of one foot, arching over, each with side shoots."""
    limbs = []
    for index in range(form["stems"]):
        turn = index * 2.399963 + rng.uniform(-0.3, 0.3)
        lean = form["lean"] * math.sqrt((index + 0.5) / form["stems"]) * rng.uniform(0.8, 1.15)
        length = form["height"] * rng.uniform(0.8, 1.08)
        points, here, angle = [np.array([math.cos(turn), math.sin(turn), 0]) * 0.1], None, lean * 0.45
        out = np.array([math.cos(turn), math.sin(turn), 0])
        here = points[0]
        for _ in range(8):
            here = here + (out * math.sin(angle) + UP * math.cos(angle)) * length / 8 + rng.normal(size=3) * 0.02
            points.append(here)
            angle += lean * 0.13
        radius = form["trunk_radius"] * rng.uniform(0.75, 1.1)
        limbs.append(Limb(points, np.linspace(radius, 0.007, len(points)), 1))
        for shoot in range(form["shoots"]):
            at = 2 + shoot * 5.5 / form["shoots"]
            low = int(at)
            foot = points[low] + (points[low + 1] - points[low]) * (at - low)
            way = unit(unit(points[low + 1] - points[low]) + unit(rng.normal(size=3)) * 0.9 + UP * 0.2)
            reach = length * rng.uniform(0.2, 0.34)
            side = [foot + way * reach * share + UP * 0.05 * share**2 for share in (0, 0.35, 0.7, 1)]
            limbs.append(Limb(side, np.linspace(0.008, 0.004, 4), 2))
    return limbs


def spruce(rng, form):
    """A mast with whorls of boughs: the upper ones reach up, the lowest sweep down and lift their tips."""
    height, radius = form["height"], form["trunk_radius"]
    mast = leaning_trunk(rng, height, 0.12)
    share = mast[:, 2] / height
    limbs = [Limb(mast, np.maximum(0.012, radius * np.clip(1 - share, 0, 1) ** 0.85), 0)]
    z, whorl = form["bare_to"], 0
    while z < height - 0.35:
        up = (z - form["bare_to"]) / (height - form["bare_to"])
        long = form["reach"] * ((1 - up) ** 0.82) * (0.72 + 0.28 * min(1, up * 7)) + 0.12
        count = rng.integers(*form["whorl"])
        for bough in range(count):
            turn = whorl * 1.1 + bough * 2 * math.pi / count + rng.uniform(-0.25, 0.25)
            length = long * rng.uniform(0.78, 1.12)
            out = np.array([math.cos(turn), math.sin(turn), 0])
            rise = 0.75 * up**1.3 - 0.28 * (1 - up)
            sag = 0.42 * (1 - up) ** 0.8
            foot = np.array([np.interp(z, mast[:, 2], mast[:, 0]), np.interp(z, mast[:, 2], mast[:, 1]), z + rng.uniform(-0.12, 0.12)])
            along = np.linspace(0, 1, 7)
            points = [
                foot + out * length * t + UP * length * (rise * t - sag * t * (1 - t) * 1.6 + 0.16 * (1 - up) * t**4)
                for t in along
            ]
            thick = np.interp(length, [0.2, form["reach"]], [0.008, 0.032])
            limbs.append(Limb(points, np.linspace(thick, 0.005, 7), 1))
        # The gaps between whorls close towards the top.
        z += form["gap"] * (1.15 - 0.6 * up) * rng.uniform(0.85, 1.15)
        whorl += 1
    return limbs
