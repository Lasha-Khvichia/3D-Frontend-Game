"""Builds the ground's detail textures from four CC0 scans, inside Blender.

Run headless from the repository root:

    D:/Blender/blender.exe --background --factory-startup \
        --python tools/blender/build_ground_textures.py -- <scan cache folder>

It downloads each scan once into the cache folder (outside the repository),
then writes two strips into public/textures/ground/:

- ground-colour.webp: per layer, how much lighter or darker each texel is than
  its surroundings, per channel (stored halved, so 0.5 means "unchanged"). The
  game multiplies the ground's own vertex colour by it, so the palette never
  changes and a far, mipmapped texel averages back to exactly 1.
- ground-relief.webp: per layer, the scan's OpenGL normal (red right, green up
  the image) and its height, 0 to 1, in blue.

Each strip is one 1024 x 1024 square per layer, stacked top to bottom in the
order of LAYERS. That order is the order of the shader's weights.
"""
import os
import sys
import urllib.request

import bpy
import numpy as np

SIZE = 1024
SOURCE = "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/{id}/{id}_{kind}_2k.jpg"
# Poly Haven, all CC0. Meadow floor, the dirt of a road, beach, mountain rock.
LAYERS = ("sparse_grass", "rocky_trail_02", "sand_01", "rock_face_03")
# Texels further than this from a pixel stop counting as its surroundings.
# Taking out the larger blotches is what stops a tile repeating visibly.
SURROUNDINGS = 96
# How much of those larger blotches is kept anyway, for some patchiness.
KEEP_BLOTCHES = 0.3
# Heights are stretched between these percentiles, so the layers compare.
HEIGHT_LOW, HEIGHT_HIGH = 1, 99


def fetch(cache, layer, kind):
    folder = os.path.join(cache, layer)
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, f"{kind}.jpg")
    if not os.path.exists(path):
        request = urllib.request.Request(
            SOURCE.format(id=layer, kind=kind), headers={"User-Agent": "ground-textures/1.0"}
        )
        with urllib.request.urlopen(request, timeout=120) as response, open(path, "wb") as out:
            out.write(response.read())
    return path


def read(path):
    """The image's stored values, 0 to 1, top row first, RGB, at SIZE."""
    image = bpy.data.images.load(path)
    image.colorspace_settings.name = "Non-Color"
    width, height = image.size
    pixels = np.array(image.pixels[:], dtype=np.float32).reshape(height, width, 4)[::-1, :, :3]
    bpy.data.images.remove(image)
    step = width // SIZE
    return pixels.reshape(SIZE, step, SIZE, step, 3).mean(axis=(1, 3))


def to_linear(srgb):
    return np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)


def wrap_blur(values, radius):
    """Three box blurs that wrap at the edges, which keeps the result tiling."""
    for _ in range(3):
        for axis in (0, 1):
            total = np.zeros_like(values)
            for shift in range(-radius, radius + 1, 4):
                total += np.roll(values, shift, axis=axis)
            values = total / len(range(-radius, radius + 1, 4))
    return values


def colour_layer(path):
    linear = to_linear(read(path))
    surroundings = wrap_blur(linear, SURROUNDINGS)
    mean = linear.mean(axis=(0, 1), keepdims=True)
    against = surroundings * (1 - KEEP_BLOTCHES) + mean * KEEP_BLOTCHES
    ratio = linear / np.maximum(against, 1e-4)
    # Storing halves caps a ratio at 2. Rescale until the capped layer still
    # averages exactly 1, or a far meadow takes a tint from the cut-off texels.
    for _ in range(4):
        ratio /= np.clip(ratio, 0, 2).mean(axis=(0, 1), keepdims=True)
    return np.clip(ratio * 0.5, 0, 1)


def relief_layer(normal_path, height_path):
    normal = read(normal_path)
    vector = normal * 2 - 1
    vector /= np.maximum(np.linalg.norm(vector, axis=2, keepdims=True), 1e-4)
    height = read(height_path)[..., 0]
    low, high = np.percentile(height, [HEIGHT_LOW, HEIGHT_HIGH])
    height = np.clip((height - low) / max(high - low, 1e-4), 0, 1)
    return np.dstack([vector[..., 0] * 0.5 + 0.5, vector[..., 1] * 0.5 + 0.5, height])


def write(strip, path):
    """Writes a top-row-first RGB strip as lossy WebP, values untouched."""
    height, width, _ = strip.shape
    image = bpy.data.images.new(os.path.basename(path), width, height, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    rgba = np.dstack([strip, np.ones((height, width), dtype=np.float32)])
    image.pixels = rgba[::-1].ravel()
    scene = bpy.context.scene
    scene.view_settings.view_transform = "Standard"
    settings = scene.render.image_settings
    settings.file_format = "WEBP"
    settings.color_mode = "RGB"
    settings.quality = 85
    image.save_render(path, scene=scene)
    bpy.data.images.remove(image)
    back = read_strip(path)
    layers = back.reshape(-1, SIZE, SIZE, 3).mean(axis=(1, 2))
    print(f"wrote {path} ({os.path.getsize(path) // 1024} KB), read back per layer: {layers.round(3)}")


def read_strip(path):
    image = bpy.data.images.load(path)
    image.colorspace_settings.name = "Non-Color"
    width, height = image.size
    pixels = np.array(image.pixels[:], dtype=np.float32).reshape(height, width, 4)
    bpy.data.images.remove(image)
    return pixels[::-1, :, :3]


def main():
    arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if not arguments:
        raise SystemExit("usage: blender --background --python build_ground_textures.py -- <cache>")
    cache = arguments[0]
    out = os.path.join(os.getcwd(), "public", "textures", "ground")
    os.makedirs(out, exist_ok=True)
    colours, reliefs = [], []
    for layer in LAYERS:
        colours.append(colour_layer(fetch(cache, layer, "diff")))
        reliefs.append(relief_layer(fetch(cache, layer, "nor_gl"), fetch(cache, layer, "disp")))
        print(f"{layer}: colour mean {colours[-1].mean(axis=(0, 1)) * 2}")
    write(np.vstack(colours), os.path.join(out, "ground-colour.webp"))
    write(np.vstack(reliefs), os.path.join(out, "ground-relief.webp"))


main()
