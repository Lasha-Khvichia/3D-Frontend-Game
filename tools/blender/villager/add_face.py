import bpy, sys, os, traceback
bpy.ops.preferences.addon_enable(module="bl_ext.blender_org.mpfb")
from bl_ext.blender_org.mpfb.services.humanservice import HumanService as H
bpy.ops.wm.open_mainfile(filepath="man.blend")
h = bpy.data.objects["Human"]
A = os.path.abspath("assets")


def add(path, kind):
    before = set(bpy.data.objects)
    try:
        H.add_mhclo_asset(os.path.join(A, path), h, asset_type=kind, subdiv_levels=0,
            material_type="MAKESKIN")
    except Exception:
        traceback.print_exc()
    new = [o for o in bpy.data.objects if o not in before]
    print(path, [(o.name, len(o.data.vertices), [m.name for m in o.data.materials]) for o in new
        if o.type == "MESH"])
    return new


add("eyes/high-poly/high-poly.mhclo", "Eyes")
add("eyebrows/eyebrow012/eyebrow012.mhclo", "Eyebrows")
add("eyelashes/eyelashes02/eyelashes02.mhclo", "Eyelashes")
add("hair/short02/short02.mhclo", "Hair")


def skin():
    m = bpy.data.materials.new("skin")
    n = m.node_tree.nodes
    b = n["Principled BSDF"]
    t = n.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(os.path.join(A,
        "skins/middleage_caucasian_male/middleage_lightskinned_male_diffuse.png"))
    m.node_tree.links.new(t.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = .55
    b.inputs["Subsurface Weight"].default_value = .12
    b.inputs["Subsurface Radius"].default_value = (.02, .008, .004)
    print("skin", t.image.size[:])
    return m


h.data.materials.clear()
h.data.materials.append(skin())
for p in h.data.polygons:
    p.material_index = 0
print(os.listdir(A+"/eyes/materials")[:12])
bpy.ops.wm.save_as_mainfile(filepath="face.blend")
import photograph
None
