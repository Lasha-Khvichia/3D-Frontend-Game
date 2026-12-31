import bpy, sys, os, math, mathutils
import photograph as R
from places import MODELS
bpy.ops.wm.open_mainfile(filepath="game.blend")
lv = sys.argv[-1]
rig = bpy.data.objects["Human.rig"]


def mat(n, col, rel=None, alpha=False):
    m = bpy.data.materials.new(n)
    nt = m.node_tree
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(MODELS+"/"+col)
    b = nt.nodes["Principled BSDF"]
    nt.links.new(t.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = .9
    b.inputs["Specular IOR Level"].default_value = .1
    if alpha:
        nt.links.new(t.outputs[1], b.inputs["Alpha"])
    if rel:
        r = nt.nodes.new("ShaderNodeTexImage")
        r.image = bpy.data.images.load(MODELS+"/"+rel)
        r.image.colorspace_settings.name = "Non-Color"
        k = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(r.outputs[0], k.inputs[1])
        nt.links.new(k.outputs[0], b.inputs["Normal"])
    return m


A = mat("a", "woodcutter-colour.webp", "woodcutter-relief.webp")
H = mat("h", "woodcutter-hair.webp", alpha=True)
for o in bpy.data.objects:
    if o.type != "MESH":
        continue
    k = o.name.split("-")
    o.hide_render = True
    if len(k) == 2 and k[0] == lv and k[1] not in("linen", "feet", "hair"):
        o.hide_render = False
        o.data.materials.clear()
        o.data.materials.append(H if k[1] in("hairUnderHat", "beard", "brows") else A)
rig.rotation_euler[2] = math.pi
bpy.context.view_layer.update()
R.look(["face", "half"], "g-"+lv, 16)
