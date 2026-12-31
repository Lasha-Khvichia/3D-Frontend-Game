"""The game's own versions of every layer: simple meshes, laid out on one picture. Saves low.blend."""
import bpy, bmesh, numpy as np, mathutils, math, os, sys, time
bpy.ops.wm.open_mainfile(filepath="assembled.blend")
sc = bpy.context.scene
t0 = time.time()
body = bpy.data.objects["Human"]
KEEP = {"skin":6200, "feet":620, "eyes":440, "doublet":1500, "cuffs":420, "collar":560, "jerkin":1900,
    "wings":420, "buttons":300, "belt":420, "buckle":110, "purse":260, "sheath":90, "knife":110,
    "breeches":1700, "garters":240, "hose":760, "shoes":1000, "hat":1100, "hatband":200, "shirt":1700,
    "drawers":640}
FINER = {"skin":2.0, "eyes":2.2, "collar":1.15, "buckle":1.3, "buttons":1.5, "shirt":.5, "drawers":.5,
    "hose":.8, "sheath":.7, "hatband":.9}


def only(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def copy_of(o, name):
    c = o.copy()
    c.data = o.data.copy()
    c.name = c.data.name = name
    sc.collection.objects.link(c)
    return c


def apply_mask(c):
    if c.data.shape_keys:
        c.shape_key_clear()
    for m in list(c.modifiers):
        if m.type == "MASK":
            with bpy.context.temp_override(object=c, active_object=c, selected_objects=[c]):
                bpy.ops.object.modifier_apply(modifier=m.name)
        else:
            c.modifiers.remove(m)


def drop(c, test):
    bm = bmesh.new()
    bm.from_mesh(c.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if test(f.calc_center_median())], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(c.data)
    bm.free()


import cut_solids as W


def past_wrist(c):
    return (abs(c.x)-W.WRIST[0])*W.FORE[0]+(c.z-W.WRIST[1])*W.FORE[1]+(-c.y-W.WRIST[2])*W.FORE[2]


low = []
src = {"skin":body, "feet":body, "eyes":bpy.data.objects["Human.high-poly"]}
src.update({o["part"]:o for o in sc.objects if o.get("part")})
if body.data.shape_keys:
    co = np.empty(len(body.data.vertices)*3, np.float32)
    k = body.shape_key_add(name="now", from_mix=True)
    k.data.foreach_get("co", co)
    body.shape_key_clear()
    body.data.vertices.foreach_set("co", co)
    body.data.update()
for part, want in KEEP.items():
    c = copy_of(src[part], "low-"+part)
    c["part"] = None
    del c["part"]
    apply_mask(c)
    if part == "skin":
        drop(c, lambda q:not(q.z > 1.445 or (abs(q.x) > .4 and past_wrist(q) > -.03 and q.z > .75)))
    if part == "eyes":
        from clear_eyes import without_cornea
        without_cornea(c.data)
    if part == "feet":
        drop(c, lambda q:not(q.z < .13 and abs(q.x) < .4))
    if part == "doublet":
        drop(c, lambda q:q.z < 1.27 and abs(q.x) < .12)
    c.data.calc_loop_triangles()
    n = len(c.data.loop_triangles)
    m = c.modifiers.new("fewer", "DECIMATE")
    m.ratio = min(1, want/n)
    only(c)
    bpy.ops.object.modifier_apply(modifier="fewer")
    c.data.materials.clear()
    c.data.shade_smooth()
    c["layer"] = part
    low.append(c)
print("simplified %.0f s"%(time.time()-t0), flush=True)
# What nothing can ever see is thrown away: every way out blocked within a few centimetres.
def tree(objs):
    v, f = [], []
    for o in objs:
        b = len(v)
        v += [p.co[:] for p in o.data.vertices]
        f += [tuple(i+b for i in q.vertices) for q in o.data.polygons]
    return mathutils.bvhtree.BVHTree.FromPolygons(v, f)


ways = [mathutils.Vector((math.cos(a)*math.sqrt(1-h*h), math.sin(a)*math.sqrt(1-h*h), h)) for i in range(40)
    for h in [1-(i+.5)/20] for a in [i*2.39996]]
dressed = [o for o in low if o["layer"] not in("shirt", "drawers", "feet")]
T = tree(dressed)
for o in low:
    if o["layer"] in("shirt", "drawers", "feet", "hose"):
        continue
    gone = []
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        c, n = f.calc_center_median(), f.normal
        if all(T.ray_cast(c+w*.0008+n*.0004, w, .045)[0] is not None for w in ways if w.dot(n) > .08):
            gone.append(f)
    k = len(gone)
    total = len(bm.faces)
    if o["layer"] == "skin":
        bmesh.ops.delete(bm, geom=[f for f in gone if f.calc_center_median().z > 1.53], context="FACES")
    else:
        bmesh.ops.delete(bm, geom=gone, context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(o.data)
    bm.free()
    print(o["layer"], total, "hidden", k)
# One layout for all.
for o in low:
    own = o["layer"] in("skin", "feet")
    if own:
        o.data.uv_layers[0].name = "sheet"
    else:
        for u in list(o.data.uv_layers):
            o.data.uv_layers.remove(u)
        o.data.uv_layers.new(name="sheet")
    a = o.data.attributes.new("own", "INT", "FACE")
    a.data.foreach_set("value", [int(own)]*len(o.data.polygons))
    a = o.data.attributes.new("finer", "FLOAT", "FACE")
    a.data.foreach_set("value", [FINER.get(o["layer"], 1.0)]*len(o.data.polygons))
    a = o.data.attributes.new("layer", "INT", "FACE")
    a.data.foreach_set("value", [list(KEEP).index(o["layer"])]*len(o.data.polygons))
bpy.ops.object.select_all(action="DESELECT")
for o in low:
    o.select_set(True)
bpy.context.view_layer.objects.active = low[0]
bpy.ops.object.join()
whole = bpy.context.object
whole.name = whole.data.name = "low"
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="DESELECT")
bpy.ops.object.mode_set(mode="OBJECT")
ow = np.empty(len(whole.data.polygons), np.int32)
whole.data.attributes["own"].data.foreach_get("value", ow)
whole.data.polygons.foreach_set("select", ow == 0)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.uv.smart_project(angle_limit=math.radians(84), island_margin=0)
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode="OBJECT")
me = whole.data
fin = np.empty(len(me.polygons), np.float32)
me.attributes["finer"].data.foreach_get("value", fin)
cor = np.repeat(fin, [len(p.loop_indices) for p in me.polygons])
uv = np.empty(len(me.loops)*2, np.float32)
me.uv_layers.active.data.foreach_get("uv", uv)
me.uv_layers.active.data.foreach_set("uv", (uv.reshape(-1, 2)*cor[:, None]).ravel())
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.pack_islands(margin=.0013, rotate=True, shape_method="CONCAVE")
bpy.ops.object.mode_set(mode="OBJECT")
me.uv_layers.active.data.foreach_get("uv", uv)
q = uv.reshape(-1, 2)
me.calc_loop_triangles()
tr = np.array([t.loops[:] for t in me.loop_triangles])
a, b, c = (q[tr[:, i]] for i in range(3))
print("sheet used %.2f"%(np.abs((b-a)[:, 0]*(c-a)[:, 1]-(b-a)[:, 1]*(c-a)[:, 0]).sum()/2), "triangles",
    len(tr), "uv range", q.min(0), q.max(0))
whole["names"] = list(KEEP)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath("low.blend"))
print("done %.0f s"%(time.time()-t0))
