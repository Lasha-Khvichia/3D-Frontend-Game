"""Builds every file the game draws its trees from. Run it with:

    blender --background --factory-startup --python tools/blender/trees/build_trees.py -- <scans> <game folder>

`<scans>` holds the photographs listed in `README.md`, `<game folder>` is this
repository. Add `barks`, `leaves` or `trees` to build only that part; the
trees need the leaf sheet to be there already.
"""
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bark_pictures  # noqa: E402
import bpy  # noqa: E402
import far_pictures  # noqa: E402
import leaf_pictures  # noqa: E402
from scene_tools import as_image, clean_scene, read_picture  # noqa: E402
from tree_forms import FORMS  # noqa: E402
from tree_meshes import tree_meshes  # noqa: E402


def export(meshes, path):
    """Every mesh as one GLB, packed the way the game's own reader unpacks it (`src/world/models/loadModel.ts`)."""
    bpy.ops.object.select_all(action="DESELECT")
    for mesh in meshes:
        mesh.materials.clear()
        item = bpy.data.objects.new(mesh.name, mesh)
        bpy.context.scene.collection.objects.link(item)
        item.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_active_vertex_color_when_no_material=True,
        export_all_vertex_colors=False,
        export_meshopt_compression_enable=True,
        export_meshopt_extension="EXT_meshopt_compression",
        export_animations=False,
    )
    print(f"wrote {path}: {os.path.getsize(path) // 1024} KB")


def build_trees(models, spans_file, scratch):
    clean_scene()
    sheet = as_image("sheet", read_picture(f"{models}/tree-leaves.webp"), colour=False)
    meshes, whole = [], []
    for name, form in FORMS.items():
        _, _, levels = tree_meshes(name, form)
        meshes += [mesh for level in levels.values() for mesh in level]
        whole.append((name, *levels["close"], form["kind"] == "spruce"))
    spans = far_pictures.pictures(whole, sheet, f"{models}/tree-pictures.webp", scratch)
    export(meshes, f"{models}/trees.glb")
    with open(spans_file, "w", encoding="utf-8", newline="\n") as file:
        json.dump({name: round(float(span), 3) for name, span in spans.items()}, file, indent=2)
        file.write("\n")


def main(scans, game, *parts):
    models = f"{game}/public/models"
    scratch = os.path.join(tempfile.gettempdir(), "tree-scratch.exr").replace("\\", "/")
    if not parts or "barks" in parts:
        bark_pictures.paint(scans, models)
    if not parts or "leaves" in parts:
        leaf_pictures.paint(scans, f"{models}/tree-leaves.webp", scratch)
    if not parts or "trees" in parts:
        build_trees(models, f"{game}/src/world/forest/pictureSpans.json", scratch)
    if os.path.exists(scratch):
        os.remove(scratch)


main(*sys.argv[sys.argv.index("--") + 1 :])
