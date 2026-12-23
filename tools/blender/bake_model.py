"""What every model script shares: baking a detailed model onto a simple one,
and writing the files the game reads.

A model here is always two things. The detailed one is never shipped: it is
baked into two pictures. The simple ones, its detail levels, are shipped, and
all of them wear the same two pictures.
"""
import os

import bpy
import numpy as np


def clean_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("world")
    scene.world = world
    return scene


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


def bake(detailed, shell, size, kind, samples, reach):
    """Bakes the detailed objects onto the shell. Returns top-row-first linear RGB.

    `reach` is how far, in metres, the detail stands off the shell either way.
    """
    width, height = size
    image = bpy.data.images.new(f"bake-{kind}", width, height, alpha=False, float_buffer=True)
    image.colorspace_settings.name = "Non-Color"
    material = bpy.data.materials.new(f"bake-{kind}")
    node = material.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = image
    material.node_tree.nodes.active = node
    shell.data.materials.clear()
    shell.data.materials.append(material)

    bpy.ops.object.select_all(action="DESELECT")
    for source in detailed:
        source.select_set(True)
    shell.select_set(True)
    bpy.context.view_layer.objects.active = shell
    bpy.context.scene.cycles.samples = samples
    options = {"pass_filter": {"COLOR"}} if kind == "DIFFUSE" else {}
    bpy.ops.object.bake(
        type=kind,
        use_selected_to_active=True,
        cage_extrusion=reach,
        max_ray_distance=reach * 2,
        margin=16,
        margin_type="EXTEND",
        **options,
    )
    pixels = np.array(image.pixels[:], dtype=np.float32).reshape(height, width, 4)
    bpy.data.images.remove(image)
    bpy.data.materials.remove(material)
    return pixels[::-1, :, :3]


def to_srgb(linear):
    linear = np.clip(linear, 0, 1)
    return np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055)


def write_webp(pixels, path, quality):
    """Writes top-row-first RGB as WebP, the stored values untouched, and reads it back to prove it."""
    height, width, _ = pixels.shape
    image = bpy.data.images.new(os.path.basename(path), width, height, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    rgba = np.dstack([pixels, np.ones((height, width), dtype=np.float32)])
    image.pixels = rgba[::-1].astype(np.float32).ravel()
    scene = bpy.context.scene
    settings = scene.render.image_settings
    settings.file_format = "WEBP"
    settings.color_mode = "RGB"
    settings.quality = quality
    image.save_render(path, scene=scene)
    bpy.data.images.remove(image)

    back = bpy.data.images.load(path)
    back.colorspace_settings.name = "Non-Color"
    read = np.array(back.pixels[:], dtype=np.float32).reshape(height, width, 4)[::-1, :, :3]
    bpy.data.images.remove(back)
    error = np.abs(read - pixels).mean()
    print(f"wrote {path}: {os.path.getsize(path)} bytes, mean error {error:.4f}")
    if error > 0.02:
        raise SystemExit(f"{path} does not read back as it was written")


def export_levels(levels, path):
    """Writes the detail levels, finest first, as one GLB: geometry only, meshopt compressed.

    No materials: the game dresses every model in its own standard material, or
    the cloud shadows, the lamp light, the mist and the snow would miss it.
    """
    bpy.ops.object.select_all(action="DESELECT")
    for level in levels:
        level.data.materials.clear()
        level.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_materials="NONE",
        export_meshopt_compression_enable=True,
        export_meshopt_extension="EXT_meshopt_compression",
        export_animations=False,
    )
    for level in levels:
        level.data.calc_loop_triangles()
        print(f"level {level.name}: {len(level.data.loop_triangles)} triangles")
    print(f"wrote {path}: {os.path.getsize(path)} bytes")
