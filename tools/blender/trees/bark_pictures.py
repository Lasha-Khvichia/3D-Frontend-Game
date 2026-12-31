"""Writes the four barks the trees wear, each as a colour and a relief picture that repeat both ways.

Oak, fir and willow bark are Poly Haven's photographs, evened out so that no
patch gives the repeat away. No free photograph of birch bark was good enough,
so the birch's is painted here: chalk white, with dark dashes round the stem and
black scars where branches fell.
"""
import math

import bpy
import numpy as np
from scene_tools import clean_scene, halved, read_picture, write_webp

# Name in the game, the photograph, how much of its colour is kept, and how light it is on average.
PHOTOGRAPHS = [
    ("oak", "jolcham_oak_bark_01", "jpg", 0.75, 0.37),
    ("pine", "fir_tree_01_bark", "png", 0.9, 0.31),
    ("willow", "bark_willow", "jpg", 0.45, 0.34),
]


def blurred(picture, wide):
    """Blurs a picture that repeats, so that its edges still meet."""
    spectrum = np.fft.rfft2(picture, axes=(0, 1))
    down = np.fft.fftfreq(picture.shape[0])[:, None]
    across = np.fft.rfftfreq(picture.shape[1])[None]
    keep = np.exp(-2 * (math.pi * wide) ** 2 * (down**2 + across**2))
    return np.fft.irfft2(spectrum * (keep[..., None] if picture.ndim == 3 else keep), s=picture.shape[:2], axes=(0, 1))


def photographed(scans, target, name, photograph, kind, colourful, light):
    colour = halved(read_picture(f"{scans}/{photograph}_diff_2k.{kind}")[..., :3], 1)
    # What is lighter or darker over a hand's breadth is evened out by two thirds.
    broad = blurred(colour, colour.shape[1] / 9)
    colour = colour * (1 - 0.66 + 0.66 * broad.mean(axis=(0, 1)) / np.maximum(broad, 0.02))
    grey = colour @ np.array([0.3, 0.59, 0.11])
    colour = grey[..., None] + (colour - grey[..., None]) * colourful
    colour *= light / colour.mean()
    print(f"{name}: usual colour {np.round(colour.mean(axis=(0, 1)), 3)}")
    write_webp(np.clip(colour, 0, 1), f"{target}/tree-bark-{name}.webp", 78)
    relief = halved(read_picture(f"{scans}/{photograph}_nor_gl_2k.{kind}")[..., :3], 2)
    write_webp(relief, f"{target}/tree-bark-{name}-relief.webp", 80)


def noise(rng, shape, across, down):
    """Soft noise that repeats, with lumps `across` by `down` pixels."""
    spectrum = np.fft.rfft2(rng.normal(size=shape))
    keep = np.exp(-2 * math.pi**2 * ((np.fft.fftfreq(shape[0])[:, None] * down) ** 2 + (np.fft.rfftfreq(shape[1])[None] * across) ** 2))
    soft = np.fft.irfft2(spectrum * keep, s=shape)
    return soft / soft.std()


def birch(target):
    """512 by 1,024 pixels for 0.8 by 1.6 metres of stem."""
    rng = np.random.default_rng(21)
    shape = (1024, 512)
    y, x = np.mgrid[0 : shape[0], 0 : shape[1]]
    peeled = noise(rng, shape, 60, 9)
    broad = noise(rng, shape, 90, 60)
    fine = noise(rng, shape, 5, 1.2)
    colour = np.array([0.83, 0.81, 0.765]) * (1 + 0.05 * peeled + 0.045 * broad + 0.03 * fine)[..., None]
    warm = np.clip(peeled * 0.6 + broad * 0.5 - 0.9, 0, 1)[..., None]
    colour = colour * (1 - warm * np.array([0.06, 0.17, 0.27]))
    height = 0.12 * peeled + 0.05 * fine

    def near(at, size):
        return (at + size / 2) % size - size / 2

    dark = np.zeros(shape)
    for _ in range(430):
        long, thick = rng.uniform(5, 14) * rng.choice([1, 1, 1, 2.6]), rng.uniform(1.1, 2.4)
        cx, cy = rng.uniform(0, shape[1]), rng.uniform(0, shape[0])
        dash = np.exp(-(np.abs(near(x - cx, shape[1]) / long) ** 3) - (near(y - cy + 1.2 * np.sin(x / 9 + cx), shape[0]) / thick) ** 2)
        dark = np.maximum(dark, dash * rng.uniform(0.45, 0.95))
    ragged = noise(rng, shape, 5, 4)
    for _ in range(9):
        wide, tall = rng.uniform(26, 62), rng.uniform(9, 24)
        cx, cy = rng.uniform(0, shape[1]), rng.uniform(0, shape[0])
        off = near(x - cx, shape[1])
        # An eyebrow over each fallen branch, its ends hanging down.
        scar = 1.25 - (np.abs(off) / wide) ** 2 - (near(y - cy - off**2 / wide * 0.32, shape[0]) / tall) ** 2 + ragged * 0.3
        dark = np.maximum(dark, np.clip(scar * 1.8, 0, 1))
    colour = colour * (1 - dark[..., None]) + np.array([0.115, 0.1, 0.09]) * (1 + 0.25 * ragged)[..., None] * dark[..., None]
    height = height * (1 - dark) + dark * (-0.9 + 0.5 * ragged)
    print(f"birch: usual colour {np.round(colour.mean(axis=(0, 1)), 3)}")
    write_webp(np.clip(colour, 0, 1), f"{target}/tree-bark-birch.webp", 80)
    height = blurred(height, 0.8)
    slope_x = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.55
    slope_y = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.55
    normal = np.dstack([-slope_x, slope_y, np.ones(shape)])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    write_webp(normal * 0.5 + 0.5, f"{target}/tree-bark-birch-relief.webp", 78)


def paint(scans, target):
    clean_scene()
    for photograph in PHOTOGRAPHS:
        photographed(scans, target, *photograph)
    birch(target)


if __name__ == "__main__":
    import sys

    paint(*sys.argv[sys.argv.index("--") + 1 :])
