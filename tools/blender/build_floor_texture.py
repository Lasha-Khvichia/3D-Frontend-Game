"""Paints the floorboards of the houses, inside Blender.

Run headless from the repository root:

    D:/Blender/blender.exe --background --factory-startup \
        --python tools/blender/build_floor_texture.py

It writes public/models/floor-colour.webp: seven boards one above the other,
each 2.56 m long and 19 cm wide, and an eighth strip as dark as the gap between
two boards. Every board goes round along its length, so a plank may start
anywhere on it. `layFloorBoards.ts` cuts the planks out of these strips: change
the strips here and change them there.

Every colour is worked out here, so nothing is downloaded.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from bake_model import clean_scene, write_webp  # noqa: E402

LONG, HIGH = 1024, 64
METRES = (2.56, 0.19)
BOARDS = 7
# Stored colours, 0 to 1: oak worn grey-brown by feet, lighter than the timber of the walls.
LIGHT, DARK, GAP = np.array([0.56, 0.43, 0.30]), np.array([0.33, 0.235, 0.155]), np.array([0.07, 0.05, 0.035])

random = np.random.default_rng(1719)


def noise(along, across):
    """Soft noise that goes round both ways, as fine as these lengths in metres, from about -1 to 1."""
    rough = np.fft.fft2(random.normal(size=(HIGH, LONG)))
    u = np.fft.fftfreq(LONG, METRES[0] / LONG)[None, :]
    v = np.fft.fftfreq(HIGH, METRES[1] / HIGH)[:, None]
    soft = np.fft.ifft2(rough * np.exp(-((u * along) ** 2 + (v * across) ** 2) * 8)).real
    return soft / (2 * soft.std())


def board():
    """One plank: rings cut lengthways, fine fibres along them, a knot or two, and worn edges."""
    v = (np.arange(HIGH) + 0.5) / HIGH
    u = (np.arange(LONG) + 0.5) / LONG * METRES[0]
    across = np.repeat((v * METRES[1])[:, None], LONG, axis=1)
    heart = random.uniform(-0.06, 0.25)
    rings = (across - heart) + 0.022 * noise(0.9, 0.12) + 0.004 * noise(0.2, 0.03)
    for _ in range(random.integers(0, 3)):
        at, high, size = random.uniform(0, METRES[0]), random.uniform(0.04, 0.15), random.uniform(0.008, 0.016)
        # The way round is the short way, or the knot is cut where the board starts again.
        away = (u[None, :] - at + METRES[0] / 2) % METRES[0] - METRES[0] / 2
        near = np.exp(-((away / (size * 3.2)) ** 2) - ((across - high) / (size * 1.5)) ** 2)
        rings = rings + near * size * 2.2
    grain = 0.5 + 0.5 * np.sin(rings * 2 * np.pi / 0.021)
    fibre = noise(0.14, 0.004)
    shade = 0.36 + 0.3 * grain**2 + 0.13 * fibre + 0.1 * noise(0.7, 0.08) + random.uniform(-0.12, 0.14)
    colour = LIGHT + (DARK - LIGHT) * np.clip(shade, 0, 1)[..., None]
    # The long edges are rounded off, and dirt lies in the gap between two boards.
    edge = np.minimum(np.arange(HIGH), HIGH - 1 - np.arange(HIGH))
    worn = np.interp(edge, [0, 1, 3, 9], [0.0, 0.55, 0.88, 1.0])[:, None, None]
    return GAP + (colour - GAP) * worn


clean_scene()
strips = [board() for _ in range(BOARDS)] + [np.broadcast_to(GAP, (HIGH, LONG, 3))]
picture = np.clip(np.concatenate(strips), 0, 1).astype(np.float32)
write_webp(picture, os.path.abspath("public/models/floor-colour.webp"), 88)
