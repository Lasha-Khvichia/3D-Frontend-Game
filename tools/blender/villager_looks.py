"""What the woodcutter's clothes are made of, painted in code: wool, linen, leather, felt and iron."""
import bpy

from bake_model import finish, material_tools


def noise(node, place, scale, detail=4.0, rough=0.55, stretch=(1, 1, 1)):
    at = node("ShaderNodeMapping", {"Vector": place, "Scale": stretch}).outputs[0]
    return node("ShaderNodeTexNoise", {"Vector": at, "Scale": scale, "Detail": detail, "Roughness": rough}).outputs[0]


def ramp(node, value, *stops):
    made = node("ShaderNodeValToRGB", {"Fac": value})
    for index, (at, colour) in enumerate(stops):
        element = made.color_ramp.elements[index] if index < 2 else made.color_ramp.elements.new(at)
        element.position, element.color = at, (*colour, 1)
    return made.outputs["Color"]


def mixed(node, share, one, other, blend="MIX"):
    made = node("ShaderNodeMix", data_type="RGBA", blend_type=blend)
    for socket, value in zip((made.inputs[0], made.inputs[6], made.inputs[7]), (share, one, other)):
        if isinstance(value, bpy.types.NodeSocket):
            made.id_data.links.new(value, socket)
        else:
            socket.default_value = value
    return made.outputs[2]


def sums(node, kind, one, other):
    return node("ShaderNodeMath", {0: one, 1: other}, operation=kind).outputs[0]


def place_of(node):
    return node("ShaderNodeTexCoord").outputs["Object"]


def cloth(name, dark, light, thread, strength, worn=(0.6, 0.6, 0.6)):
    """Woven or knitted: two runs of thread, the colour uneven as home dyeing leaves it, dirt low down."""
    material, node = material_tools(name)
    place = place_of(node)
    axes = node("ShaderNodeSeparateXYZ", {"Vector": place})
    runs = []
    for axis in ("X", "Y", "Z"):
        wave = sums(node, "SINE", sums(node, "MULTIPLY", axes.outputs[axis], thread), 0)
        runs.append(wave)
    weave = sums(node, "ADD", sums(node, "MULTIPLY", runs[0], runs[2]), sums(node, "MULTIPLY", runs[1], runs[2]))
    blotch = noise(node, place, 9, 5, 0.6)
    fluff = noise(node, place, 420, 2, 0.6)
    colour = ramp(node, sums(node, "ADD", sums(node, "MULTIPLY", blotch, 0.75), sums(node, "MULTIPLY", fluff, 0.3)), (0.32, dark), (0.72, light))
    dirt = node("ShaderNodeMapRange", {"Value": axes.outputs["Z"], "From Min": 0.75, "From Max": 0.1, "To Min": 0.0, "To Max": 0.55}).outputs[0]
    colour = mixed(node, sums(node, "MULTIPLY", dirt, noise(node, place, 26, 5, 0.7)), colour, (0.075, 0.05, 0.03, 1))
    height = sums(node, "ADD", sums(node, "MULTIPLY", weave, 0.35), fluff)
    finish(node, colour, height, strength)
    return material


def hide(name, dark, light, strength):
    """Leather: dark in the grain, rubbed pale where it is handled."""
    material, node = material_tools(name)
    place = place_of(node)
    grain = node("ShaderNodeTexVoronoi", {"Vector": place, "Scale": 260.0}, feature="F1").outputs["Distance"]
    rubbed = noise(node, place, 14, 6, 0.65)
    scars = noise(node, place, 60, 3, 0.8, (1, 1, 0.25))
    colour = ramp(node, sums(node, "ADD", sums(node, "MULTIPLY", rubbed, 0.8), sums(node, "MULTIPLY", scars, 0.25)), (0.36, dark), (0.74, light))
    finish(node, colour, sums(node, "SUBTRACT", sums(node, "MULTIPLY", rubbed, 0.8), sums(node, "MULTIPLY", grain, 0.5)), strength)
    return material


def felt(name, dark, light):
    material, node = material_tools(name)
    place = place_of(node)
    fuzz, blotch = noise(node, place, 300, 4, 0.7), noise(node, place, 11, 5, 0.6)
    finish(node, ramp(node, sums(node, "ADD", sums(node, "MULTIPLY", fuzz, 0.4), sums(node, "MULTIPLY", blotch, 0.6)), (0.36, dark), (0.68, light)), fuzz, 0.35)
    return material


def iron(name):
    material, node = material_tools(name)
    rust = noise(node, place_of(node), 90, 5, 0.7)
    finish(node, ramp(node, rust, (0.4, (0.1, 0.095, 0.09)), (0.7, (0.16, 0.085, 0.045))), rust, 0.2)
    return material


def looks():
    """Every surface he wears, by the name `villager_shape.py` gives it."""
    return {
        "leather": hide("leather", (0.035, 0.017, 0.009), (0.15, 0.078, 0.038), 0.55),
        "strap": hide("strap", (0.016, 0.009, 0.006), (0.06, 0.031, 0.018), 0.5),
        "thong": hide("thong", (0.02, 0.011, 0.007), (0.06, 0.034, 0.02), 0.3),
        "shoe": hide("shoe", (0.018, 0.0105, 0.007), (0.08, 0.046, 0.028), 0.6),
        "linen": cloth("linen", (0.4, 0.345, 0.26), (0.6, 0.54, 0.43), 3600, 0.3),
        "doublet": cloth("doublet", (0.155, 0.115, 0.075), (0.3, 0.23, 0.155), 2300, 0.55),
        "breeches": cloth("breeches", (0.05, 0.048, 0.042), (0.115, 0.108, 0.092), 2300, 0.55),
        "hose": cloth("hose", (0.23, 0.185, 0.13), (0.38, 0.315, 0.23), 1500, 0.8),
        "felt": felt("felt", (0.026, 0.0195, 0.015), (0.075, 0.057, 0.043)),
        "iron": iron("iron"),
        "wood": hide("wood", (0.07, 0.04, 0.02), (0.2, 0.125, 0.065), 0.3),
    }
