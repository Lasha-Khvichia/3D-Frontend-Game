"""Sewn surfaces: cloth and leather that show their seams, their stitches, their edges and where they rub."""
import bpy, sys
from bake_model import material_tools
from villager_looks import noise, ramp, mixed, sums, place_of, looks as old


def tools(name):
    m, node = material_tools(name)
    at = lambda n:node("ShaderNodeAttribute", attribute_name=n).outputs["Fac"]
    def near(v, middle, half):
        return node("ShaderNodeMapRange", {"Value":node("ShaderNodeMath", {0:sums(node, "SUBTRACT", v,
            middle)}, operation="ABSOLUTE").outputs[0], "From Min":half*1.25, "From Max":half*.6},
            interpolation_type="SMOOTHSTEP").outputs[0]
    def under(v, a, b):
        return node("ShaderNodeMapRange", {"Value":v, "From Min":b, "From Max":a},
            interpolation_type="SMOOTHSTEP").outputs[0]
    return m, node, at, near, under


def stitches(node, at, near, dist, run, off, thread, pitch, share=.62):
    dash = near(sums(node, "FRACT", sums(node, "DIVIDE", run, pitch), 0), .5, share/2)
    return sums(node, "MULTIPLY", near(dist, off, thread), dash)


def surface(node, colour, height):
    b = node("ShaderNodeBump", {"Height":height, "Strength":1.0, "Distance":1.0})
    s = node("ShaderNodeBsdfDiffuse", {"Color":colour, "Normal":b.outputs["Normal"]})
    node("ShaderNodeOutputMaterial", {"Surface":s.outputs[0]})


def garment(name, base, light, dark, grain, thread, seams=(.0040, .00075, .0052), hem=.0055, lap=False,
    wear=.5, stitch_height=.0005):
    """`grain(node, place)` gives the bare stuff: a value for its colour and a height in metres."""
    m, node, at, near, under = tools(name)
    place = place_of(node)
    tone, height = grain(node, place)
    colour = ramp(node, tone, (.25, dark), (.5, base), (.78, light))
    seam, run, edge, erun = at("seam"), at("run"), at("edge"), at("erun")
    off, half, pitch = seams
    # Rubbed pale on every ridge and edge, dark in every crease.
    point = node("ShaderNodeNewGeometry").outputs["Pointiness"]
    ridge = node("ShaderNodeMapRange", {"Value":point, "From Min":.505, "From Max":.56}).outputs[0]
    dip = node("ShaderNodeMapRange", {"Value":point, "From Min":.495, "From Max":.44}).outputs[0]
    rub = sums(node, "MULTIPLY", sums(node, "ADD", ridge, sums(node, "MULTIPLY", under(edge, .0008, .006),
        .8)), sums(node, "MULTIPLY", noise(node, place, 45, 4, .7), wear*1.6))
    colour = mixed(node, rub, colour, (*[min(1, c*1.45+.015) for c in light], 1))
    colour = mixed(node, sums(node, "MULTIPLY", dip, .55), colour, (*[c*.45 for c in dark], 1))
    groove = under(seam, .0002, .0016)
    colour = mixed(node, sums(node, "MULTIPLY", groove, .75), colour, (*[c*.3 for c in dark], 1))
    sew = sums(node, "MAXIMUM", stitches(node, at, near, seam, run, off, half, pitch), stitches(node, at,
        near, edge, erun, hem, half, pitch)) if hem else stitches(node, at, near, seam, run, off, half,
        pitch)
    pucker = sums(node, "MULTIPLY", sums(node, "SINE", sums(node, "MULTIPLY", run, 1050), 0), sums(node,
        "MULTIPLY", under(seam, .001, .012), .00016))
    height = sums(node, "ADD", height, pucker)
    height = sums(node, "SUBTRACT", height, sums(node, "MULTIPLY", groove, .0011))
    height = sums(node, "SUBTRACT", height, sums(node, "MULTIPLY", near(edge, hem or 1, .0022),
        .00022)) if hem else height
    if lap:
        v, u = at("lap"), at("rise")
        on = under(at("front"), .4, .6)
        front = lambda x:sums(node, "MULTIPLY", x, at("front"))
        over = under(v, -.0003, .0006)
        height = sums(node, "ADD", height, front(sums(node, "MULTIPLY", over, .0016)))
        crack = front(near(v, .0007, .0007))
        colour = mixed(node, sums(node, "MULTIPLY", crack, .9), colour, (*[c*.15 for c in dark], 1))
        sew = sums(node, "MAXIMUM", sew, front(stitches(node, at, near, v, u, -.0045, half, pitch)))
        sew = sums(node, "MAXIMUM", sew, front(stitches(node, at, near, v, u, -.021, half, pitch)))
        row = sums(node, "SUBTRACT", sums(node, "FRACT", sums(node, "ADD", sums(node, "DIVIDE", sums(node,
            "SUBTRACT", u, 1.066), .0305), .5), 0), .5)
        low = under(u, 1.05, 1.056)
        row = sums(node, "ADD", row, sums(node, "SUBTRACT", 1.0, node("ShaderNodeMapRange", {"Value":u,
            "From Min":1.05, "From Max":1.056}).outputs[0]))
        slot = sums(node, "MULTIPLY", near(row, 0, .035), front(near(v, -.0098, .0088)))
        colour = mixed(node, slot, colour, (*[c*.2 for c in dark], 1))
        rim = sums(node, "MULTIPLY", near(row, 0, .085), front(near(v, -.0098, .0105)))
        height = sums(node, "ADD", height, sums(node, "MULTIPLY", sums(node, "SUBTRACT", rim, sums(node,
            "MULTIPLY", slot, 2.2)), .0004))
    colour = mixed(node, sums(node, "MULTIPLY", sew, .85), colour, (*thread, 1))
    surface(node, colour, sums(node, "ADD", height, sums(node, "MULTIPLY", sew, stitch_height)))
    return m


def hide_grain(node, place):
    cell = node("ShaderNodeTexVoronoi", {"Vector":place, "Scale":620.0},
        feature="DISTANCE_TO_EDGE").outputs["Distance"]
    big = noise(node, place, 7, 3, .5)
    mid = noise(node, place, 38, 5, .7)
    scar = noise(node, place, 55, 3, .85, (1, 1, .18))
    tone = sums(node, "ADD", sums(node, "ADD", sums(node, "MULTIPLY", big, .38), sums(node, "MULTIPLY", mid,
        .38)), sums(node, "MULTIPLY", scar, .24))
    h = sums(node, "ADD", sums(node, "MULTIPLY", sums(node, "MINIMUM", cell, .25), .00055), sums(node,
        "MULTIPLY", mid, .0008))
    return tone, h


def woven(thread, deep, fluff=.00025):
    def grain(node, place):
        a = node("ShaderNodeSeparateXYZ", {"Vector":node("ShaderNodeMapping", {"Vector":place,
            "Rotation":(.35, .25, .6)}).outputs[0]})
        w = [sums(node, "SINE", sums(node, "MULTIPLY", a.outputs[k], thread), 0) for k in "XYZ"]
        weave = sums(node, "ADD", sums(node, "MULTIPLY", w[0], w[2]), sums(node, "MULTIPLY", w[1], w[2]))
        fuzz = noise(node, place, 900, 2, .6)
        slub = noise(node, place, 120, 3, .6, (1, 1, .12))
        big = noise(node, place, 8, 4, .55)
        tone = sums(node, "ADD", sums(node, "ADD", sums(node, "MULTIPLY", big, .45), sums(node, "MULTIPLY",
            slub, .3)), sums(node, "MULTIPLY", fuzz, .25))
        return tone, sums(node, "ADD", sums(node, "MULTIPLY", weave, deep), sums(node, "MULTIPLY", fuzz,
            fluff))
    return grain


def looks():
    L = old()
    L.update({"jerkin":garment("jerkin", (.088, .044, .022), (.14, .075, .04), (.043, .021, .011),
        hide_grain, (.33, .24, .14), lap=True, wear=.55), "doublet":garment("doublet", (.205, .165, .112),
        (.285, .235, .165), (.125, .098, .065), woven(2500, .00012), (.1, .08, .055), seams=(.003, .0005,
        .004), wear=.18, stitch_height=.0002), "breeches":garment("breeches", (.062, .05, .036), (.1, .083,
        .062), (.034, .027, .019), woven(2300, .00014), (.13, .105, .075), seams=(.0032, .0005, .0042),
        wear=.25, stitch_height=.0002), "hose":garment("hose", (.3, .245, .17), (.4, .335, .245), (.2, .16,
        .105), woven(1500, .0003), (.2, .16, .1), seams=(.0025, .0006, .004), hem=0, wear=.1,
        stitch_height=.0002), "linen":garment("linen", (.52, .46, .355), (.64, .58, .47), (.4, .345, .255),
        woven(3800, .00007, .00008), (.36, .31, .22), seams=(.0025, .00045, .0034), hem=.0045, wear=.1,
        stitch_height=.00018)})
    m, node, at, near, under = tools("garter")
    place = place_of(node)
    t, h = woven(1900, .0002)(node, place)
    surface(node, ramp(node, t, (.25, (.13, .018, .012)), (.7, (.27, .045, .03))), h)
    L["garter"] = m
    m, node, at, near, under = tools("horn")
    place = place_of(node)
    t = noise(node, place, 260, 3, .6)
    surface(node, ramp(node, t, (.35, (.05, .03, .018)), (.65, (.19, .13, .08))), sums(node, "MULTIPLY", t,
        .0002))
    L["horn"] = m
    return L
