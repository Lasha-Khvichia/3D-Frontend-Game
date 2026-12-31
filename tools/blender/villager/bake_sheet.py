"""Bakes every layer's colour, shade and relief onto the one sheet, each only from its own sewn original."""
import bpy, bmesh, numpy as np, os, sys, time
t0 = time.time()
which = sys.argv[sys.argv.index("--")+1]
bpy.ops.wm.open_mainfile(filepath="low.blend")
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
whole = bpy.data.objects["low"]
names = list(whole["names"])
GROUPS = [["skin", "jerkin", "breeches", "hat", "cuffs", "shoes"], ["eyes", "doublet", "belt", "hatband",
    "hose", "collar", "purse", "sheath"], ["wings", "buttons", "buckle", "garters", "knife"], ["shirt",
    "feet"], ["drawers"]]
high = {o["part"]:o for o in sc.objects if o.get("part")}
high["skin"] = bpy.data.objects["Human"]
high["feet"] = high["skin"]
high["eyes"] = bpy.data.objects["Human.high-poly"]
for o in sc.objects:
    for m in o.modifiers:
        if m.type == "ARMATURE":
            m.show_viewport = m.show_render = False
sk = bpy.data.objects["Human"].data.materials[0].node_tree.nodes["Principled BSDF"]
sk.inputs["Subsurface Weight"].default_value = 0
sk.inputs["Specular IOR Level"].default_value = 0
m = bpy.data.objects["Human"].modifiers.new("fine", "SUBSURF")
m.levels = m.render_levels = 1
lay = np.empty(len(whole.data.polygons), np.int32)
whole.data.attributes["layer"].data.foreach_get("value", lay)


def part_mesh(group):
    c = whole.copy()
    c.data = whole.data.copy()
    sc.collection.objects.link(c)
    own = {names.index(n) for n in group}
    bm = bmesh.new()
    bm.from_mesh(c.data)
    k = bm.faces.layers.int["layer"]
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[k] not in own], context="FACES")
    bm.to_mesh(c.data)
    bm.free()
    return c


from clear_eyes import without_cornea
without_cornea(high["eyes"].data)
e = bpy.data.materials.new("eyes")
t = e.node_tree.nodes.new("ShaderNodeTexImage")
t.image = bpy.data.images.load(os.path.abspath("assets/eyes/materials/brownlight_eye.png"))
d = e.node_tree.nodes.new("ShaderNodeBsdfDiffuse")
e.node_tree.links.new(t.outputs[0], d.inputs[0])
e.node_tree.links.new(d.outputs[0], next(x for x in e.node_tree.nodes
    if x.type == "OUTPUT_MATERIAL").inputs[0])
high["eyes"].data.materials.clear()
high["eyes"].data.materials.append(e)
whole.hide_render = True
lows = [part_mesh(g) for g in GROUPS]
S = {"colour":2048, "shade":1024, "relief":1024}[which]
im = bpy.data.images.new("sheet", S, S, alpha=False, float_buffer=True)
im.colorspace_settings.name = "Non-Color"
im.pixels.foreach_set(np.full(S*S*4, -1, np.float32))
mat = bpy.data.materials.new("bake")
n = mat.node_tree.nodes.new("ShaderNodeTexImage")
n.image = im
mat.node_tree.nodes.active = n
out = np.full((S, S, 3), -1.0, np.float32)
for g, l in zip(GROUPS, lows):
    linen = g[0] in("shirt", "drawers")
    l.data.materials.clear()
    l.data.materials.append(mat)
    for o in sc.objects:
        if o.type != "MESH":
            continue
        p = o.get("part")
        o.hide_render = not(o is l or (p in("shirt", "drawers", "hose") if linen else (p is not None
            and p not in("shirt", "drawers"))) or o.name in("Human", "Human.high-poly"))
        if o in lows and o is not l:
            o.hide_render = True
    bpy.ops.object.select_all(action="DESELECT")
    for q in g:
        high[q].hide_set(False)
        high[q].select_set(True)
    l.select_set(True)
    bpy.context.view_layer.objects.active = l
    sc.cycles.samples = {"colour":8, "shade":48, "relief":4}[which]
    im.pixels.foreach_set(np.full(S*S*4, -1, np.float32))
    im.update()
    kw = {"pass_filter":{"COLOR"}} if which == "colour" else {}
    bpy.ops.object.bake(type={"colour":"DIFFUSE", "shade":"AO", "relief":"NORMAL"}[which],
        use_selected_to_active=True, cage_extrusion=.0045, max_ray_distance=.012, margin=0, use_clear=False,
        **kw)
    a = np.empty(S*S*4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(S, S, 4)[:,:,:3]
    hit = a.min(2) >= -.001
    out[hit] = a[hit]
    print(which, g[0], "texels", int(hit.sum()), "%.0f s"%(time.time()-t0), flush=True)
np.save(which+".npy", out)
print("saved", which, "covered %.2f"%((out[:,:, 0] >= 0).mean()))
