"""Everything he wears, in the man's own frame, bound to his bones."""
import bpy, bmesh, sys, os, math, mathutils, numpy as np
from cloth_looks import looks
bpy.ops.wm.open_mainfile(filepath="groomed.blend")
s = bpy.context.scene
L = looks()
body = bpy.data.objects["Human"]
rig = bpy.data.objects["Human.rig"]
half = mathutils.Matrix.Rotation(math.pi, 4, "Z")
RIGID = {"hat":"head", "hatband":"head", "beard":"head", "Human.short02":"head", "Human.eyebrow012":"head",
    "Human.eyelashes02":"head", "Human.high-poly":"head", "purse":"pelvis", "sheath":"pelvis",
    "knife":"pelvis", "buckle":"spine_01"}
worn = []
THICK = {'shirt':.0009, 'drawers':.0009, 'doublet':.0016, 'breeches':.0016, 'hose':.0012, 'jerkin':.0026,
    'wings':.0028, 'collar':.0011}
import cut_solids as W
for n in "shirt drawers doublet breeches hose garters jerkin wings buttons belt buckle purse sheath knife shoes cuffs collar hat hatband".split():
    with bpy.data.libraries.load(os.path.abspath(n+".blend")) as (a, b):
        b.objects = a.objects
    for o in b.objects:
        s.collection.objects.link(o)
        o.vertex_groups.clear()
        o.modifiers.clear()
        if n == "jerkin":
            import sew_clothes as K
            p = K.home(o)
            for k, v in (("lap", p[0]-.013), ("rise", p[1]), ("front",
                (p[2] > .03) & (p[1] > .8) & (np.abs(p[0]) < .06))):
                o.data.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", np.asarray(v,
                    np.float32))
        o.data.transform(half)
        o.data.materials.clear()
        o.data.materials.append(L[{"shirt":"linen", "drawers":"linen", "collar":"linen", "cuffs":"linen",
            "garters":"garter"}.get(n, o.get("look", n))])
        worn.append(o)
        if n == "collar":
            # One side of it fell badly. The good side is used twice.
            m = o.modifiers.new("twice", "MIRROR")
            m.use_axis = (True, False, False)
            m.use_bisect_axis = (True, False, False)
            m.use_bisect_flip_axis = (True, False, False)
            m.merge_threshold = .0008
            with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
                bpy.ops.object.modifier_apply(modifier="twice")
        o["part"] = n
        if n in THICK:
            m = o.modifiers.new("thick", "SOLIDIFY")
            m.thickness = THICK[n]
            m.offset = -1


def bind(o):
    if o.name in RIGID or o.name.split(".00")[0] in RIGID:
        o.vertex_groups.clear()
        g = o.vertex_groups.new(name=RIGID.get(o.name) or RIGID[o.name.split(".00")[0]])
        g.add(range(len(o.data.vertices)), 1, "REPLACE")
    else:
        for g in body.vertex_groups:
            if g.name in rig.data.bones:
                o.vertex_groups.new(name=g.name)
        m = o.modifiers.new("borrow", "DATA_TRANSFER")
        m.object = body
        m.use_vert_data = True
        m.data_types_verts = {"VGROUP_WEIGHTS"}
        m.vert_mapping = "POLYINTERP_NEAREST"
        m.layers_vgroup_select_src = "ALL"
        m.layers_vgroup_select_dst = "NAME"
        o.modifiers.move(len(o.modifiers)-1, 0)
        with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
            bpy.ops.object.modifier_apply(modifier="borrow")
    for m in [m for m in o.modifiers if m.type == "ARMATURE"]:
        o.modifiers.remove(m)
    m = o.modifiers.new("bones", "ARMATURE")
    m.object = rig
    o.modifiers.move(len(o.modifiers)-1, 0)


for o in worn+[x for x in s.objects if x.type == "MESH" and x.name != "Human" and x not in worn]:
    bind(o)
print("bound", [(o.name, len(o.data.vertices)) for o in worn])
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath("assembled.blend"))
