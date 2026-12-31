"""Photographs every tree from all sides, for the trees too far away to be drawn as trees.

One sheet holds them all. It has no colours, only shares: red is how much of a
point is leaf, green how light what is seen there is, and blue how much of it
would be wood with no leaf on the tree. The game has the colours of the day, and
thins the leaves by itself in autumn.

The sheet's layout is written here and in the game's `farPictureLayout.ts`.
"""
import math

import bpy
import mathutils
import numpy as np
from scene_tools import photograph, write_webp

SIDES = 8
# How far above the tree the camera is, in radians: level with it, over it, and far over it.
HEIGHTS = (0.0, 0.55, 1.12)
# A picture's side in pixels: the level ones are what a walker sees, and are twice as fine.
FINE, COARSE = 256, 128
WIDTH, DEPTH = 4096, 1536
UNDER_FOOT = 0.06
# Light is written as a share of this.
LIGHTEST = 1.25
# How much of a point of the leaf sheet has to be covered to show.
SOLID = 0.4


def shows(name, red, blue, sheet=None, cut_by=None):
    """A material that glows with shares: how much leaf, how light, how much wood.

    `cut_by` is what of the leaf sheet it is cut out by: its leaves ("Alpha") or its twigs ("Blue").
    """
    material = bpy.data.materials.new(name)
    tree = material.node_tree
    tree.nodes.clear()
    make, link = tree.nodes.new, tree.links.new
    light = make("ShaderNodeAttribute")
    light.attribute_name = "light"
    value = light.outputs["Fac"]
    image = None
    if sheet:
        image = make("ShaderNodeTexImage")
        image.image = sheet
        parts = make("ShaderNodeSeparateColor")
        link(image.outputs["Color"], parts.inputs[0])
        edge = image.outputs["Alpha"] if cut_by == "Alpha" else parts.outputs[cut_by]
    if cut_by == "Alpha":
        # Red and green are each half a leaf's light, so together they are all of it.
        both, times = make("ShaderNodeMath"), make("ShaderNodeMath")
        times.operation = "MULTIPLY"
        link(parts.outputs["Red"], both.inputs[0])
        link(parts.outputs["Green"], both.inputs[1])
        link(both.outputs[0], times.inputs[0])
        link(value, times.inputs[1])
        value = times.outputs[0]
    share = make("ShaderNodeMath")
    share.operation = "DIVIDE"
    share.inputs[1].default_value = LIGHTEST
    link(value, share.inputs[0])
    colour, glow = make("ShaderNodeCombineColor"), make("ShaderNodeEmission")
    colour.inputs[0].default_value, colour.inputs[2].default_value = red, blue
    link(share.outputs[0], colour.inputs[1])
    link(colour.outputs[0], glow.inputs["Color"])
    end = glow.outputs[0]
    if image:
        over, clear, cut_out = make("ShaderNodeMath"), make("ShaderNodeBsdfTransparent"), make("ShaderNodeMixShader")
        over.operation = "GREATER_THAN"
        over.inputs[1].default_value = SOLID
        link(edge, over.inputs[0])
        link(over.outputs[0], cut_out.inputs[0])
        link(clear.outputs[0], cut_out.inputs[1])
        link(end, cut_out.inputs[2])
        end = cut_out.outputs[0]
    link(end, make("ShaderNodeOutputMaterial").inputs["Surface"])
    return material


def span_of(meshes):
    """The side of the square a tree fits in from every side, in metres."""
    points = np.vstack([np.array([point.co for point in mesh.vertices]) for mesh in meshes])
    tall = points[:, 2].max()
    wide = np.hypot(points[:, 0], points[:, 1]).max() * 2
    return max(tall / (1 - UNDER_FOOT) * 1.02, wide * 1.04)


def row(meshes, span, heights, pixels, scratch):
    """The tree from all its sides next to one another, a line for each height, photographed at once."""
    scene = bpy.context.scene
    stood = []
    for line, height in enumerate(heights):
        rise, level = math.sin(height), math.cos(height)
        for side in range(SIDES):
            sin, cos = math.sin(side / SIDES * 2 * math.pi), math.cos(side / SIDES * 2 * math.pi)
            # The game's z is Blender's y: the same three directions its shader builds.
            turn = mathutils.Matrix(((-cos, sin, 0), (-sin * rise, -cos * rise, level), (sin * level, cos * level, rise))).to_4x4()
            middle = mathutils.Matrix.Translation((0, 0, -span * (0.5 - UNDER_FOOT)))
            place = mathutils.Matrix.Translation(((side + 0.5) * span, -(line + 0.5) * span, 0))
            for mesh in meshes:
                item = bpy.data.objects.new("view", mesh)
                item.matrix_world = place @ turn @ middle
                scene.collection.objects.link(item)
                stood.append(item)
    size = (SIDES * pixels, len(heights) * pixels)
    centre = (SIDES * span / 2, -len(heights) * span / 2, 0)
    seen = photograph(centre, (1, 0, 0), (0, 1, 0), (0, 0, 1), SIDES * span, size, scratch)
    for item in stood:
        bpy.data.objects.remove(item)
    return seen


def pictures(trees, sheet, target, scratch):
    """`trees` are the finest wood and leaves of every shape, in the game's order. Gives the metres each picture spans."""
    scene = bpy.context.scene
    scene.cycles.samples = 64
    scene.cycles.pixel_filter_type = "BOX"
    scene.cycles.filter_width = 1.0
    scene.world.color = (0, 0, 0)
    bark, leaf = shows("wood", 0, 1), shows("leaf", 1, 0, sheet, "Alpha")
    twig = shows("twig", 0, 1, sheet, "Blue")
    whole = np.zeros((DEPTH, WIDTH, 3), dtype=np.float32)
    spans = {}
    for number, (name, wood, leaves, evergreen) in enumerate(trees):
        span = spans[name] = span_of([wood, leaves])
        wood.materials.clear()
        wood.materials.append(bark)

        def dressed(material):
            leaves.materials.clear()
            leaves.materials.append(material)
            return [wood, leaves]

        for heights, pixels in ((HEIGHTS[:1], FINE), (HEIGHTS[1:], COARSE)):
            seen = row(dressed(leaf), span, heights, pixels, scratch)
            bare = row([wood] if evergreen else dressed(twig), span, heights, pixels, scratch)
            shares = np.dstack([seen[..., 0], as_light(seen, bare), np.clip(bare[..., 2], 0, 1)])
            for line in range(len(heights)):
                for side in range(SIDES):
                    piece = shares[line * pixels : (line + 1) * pixels, side * pixels : (side + 1) * pixels]
                    if pixels == FINE:
                        place = number * SIDES + side
                        down, across = divmod(place, WIDTH // FINE)
                        top = down * FINE
                    else:
                        place = number * SIDES * 2 + line * SIDES + side
                        down, across = divmod(place, WIDTH // COARSE)
                        top = WIDTH // FINE // 4 * FINE + down * COARSE
                    whole[top : top + pixels, across * pixels : (across + 1) * pixels] = piece
        print(f"{name}: a picture is {span:.2f} m across")
    # Independent numbers, not a colour: only a lossless file keeps them apart.
    write_webp(np.round(whole * 31) / 31, target, 100)
    return spans


def as_light(seen, bare):
    """How light a point is: as it is seen with leaves on, or bare, or, where there is nothing, as light as is usual."""
    cover, bared = seen[..., 0] + seen[..., 2], bare[..., 2]
    light = np.full(cover.shape, seen[..., 1].sum() / max(cover.sum(), 1e-6), dtype=np.float32)
    light = np.where(bared > 0.05, bare[..., 1] / np.maximum(bared, 0.05), light)
    return np.clip(np.where(cover > 0.05, seen[..., 1] / np.maximum(cover, 0.05), light), 0, 1)
