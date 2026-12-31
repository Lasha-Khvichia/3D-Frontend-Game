"""Small things every script of this folder does in Blender: a clean scene, pictures in and out, a square photograph."""
import os

import bpy
import numpy as np


def clean_scene(samples=48):
    """An empty scene that renders on the graphics card where there is one, and on the processor where not."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.transparent_max_bounces = 64
    scene.view_settings.view_transform = "Standard"
    scene.render.film_transparent = True
    scene.world = bpy.data.worlds.new("world")
    bpy.ops.preferences.addon_enable(module="cycles")
    choices = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        choices.compute_device_type = kind
        choices.get_devices()
        cards = [device for device in choices.devices if device.type == kind]
        if cards:
            for device in choices.devices:
                device.use = device.type == kind
            scene.cycles.device = "GPU"
            break
    return scene


def read_picture(path):
    """A picture's stored values from 0 to 1, top row first, three or four to a pixel."""
    image = bpy.data.images.load(path)
    image.colorspace_settings.name = "Non-Color"
    width, height = image.size
    pixels = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(height, width, 4)[::-1]


def as_image(name, pixels, colour=True):
    """Pixels, top row first, as an image a material can wear."""
    height, width = pixels.shape[:2]
    if pixels.shape[2] == 3:
        pixels = np.dstack([pixels, np.ones((height, width), dtype=np.float32)])
    image = bpy.data.images.new(name, width, height, alpha=True, float_buffer=False)
    image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    image.alpha_mode = "CHANNEL_PACKED"
    image.pixels.foreach_set(pixels[::-1].astype(np.float32).ravel())
    image.update()
    return image


def write_webp(pixels, path, quality):
    """RGB or RGBA from 0 to 1, top row first, stored just as it is; read back to prove it."""
    height, width, deep = pixels.shape
    image = as_image(os.path.basename(path), np.clip(pixels, 0, 1), colour=False)
    settings = bpy.context.scene.render.image_settings
    settings.file_format = "WEBP"
    settings.color_mode = "RGBA" if deep == 4 else "RGB"
    settings.quality = quality
    image.save_render(path, scene=bpy.context.scene)
    bpy.data.images.remove(image)
    back, sent = read_picture(path), np.clip(pixels, 0, 1)
    solid = sent[..., 3] > 0.5 if deep == 4 else np.ones((height, width), dtype=bool)
    error = np.abs(back[..., :deep] - sent)[solid].mean()
    print(f"wrote {path}: {width}x{height}, {os.path.getsize(path) // 1024} KB, mean error {error:.4f}")
    if error > 0.05:
        raise SystemExit(f"{path} does not read back as it was written")


def photograph(centre, right, up, out, size, pixels, scratch):
    """The scene seen straight on, `size` metres across and `pixels` wide and high, as linear RGBA with its alpha multiplied in."""
    import mathutils

    scene = bpy.context.scene
    lens = bpy.data.cameras.new("lens")
    lens.type = "ORTHO"
    lens.ortho_scale = size
    lens.clip_end = 400
    camera = bpy.data.objects.new("camera", lens)
    scene.collection.objects.link(camera)
    turn = mathutils.Matrix((right, up, out)).transposed().to_4x4()
    camera.matrix_world = mathutils.Matrix.Translation(np.asarray(centre) + np.asarray(out) * 200) @ turn
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = pixels
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "32"
    scene.render.filepath = scratch
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(camera)
    return read_picture(scratch)


def halved(pixels, times=1):
    for _ in range(times):
        pixels = (pixels[0::2, 0::2] + pixels[1::2, 0::2] + pixels[0::2, 1::2] + pixels[1::2, 1::2]) / 4
    return pixels


def to_srgb(linear):
    linear = np.clip(linear, 0, 1)
    return np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055)


def spread(colour, alpha, rounds=40):
    """Carries colour out past the edge of what is solid, so no dark line shows round a leaf."""
    colour, known = colour.copy(), alpha > 0.02
    colour[~known] = 0
    for _ in range(rounds):
        if known.all():
            break
        total = np.zeros_like(colour)
        count = np.zeros(known.shape)
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            total += np.roll(colour * known[..., None], step, axis)
            count += np.roll(known, step, axis)
        fresh = ~known & (count > 0)
        colour[fresh] = total[fresh] / count[fresh][:, None]
        known |= fresh
    usual = colour[known].mean(axis=0)
    colour[~known] = usual
    return colour
