"""The levels, the hair's own picture, the bones: woodcutter.glb, woodcutter-hair.webp and joints.json."""
import bpy, bmesh, numpy as np, mathutils, math, os, json, time
from places import JOINTS, MODELS
t0 = time.time()
rng = np.random.default_rng(7)
bpy.ops.wm.open_mainfile(filepath="low.blend")
sc = bpy.context.scene
whole = bpy.data.objects["low"]
names = list(whole["names"])
rig = bpy.data.objects["Human.rig"]
LAYERS = {"skin":["skin", "eyes"], "feet":["feet"], "linen":["shirt", "drawers"], "hose":["hose",
    "garters"], "breeches":["breeches"], "doublet":["doublet", "cuffs", "collar"], "jerkin":["jerkin",
    "wings", "buttons", "belt", "buckle", "purse", "sheath", "knife"], "shoes":["shoes"], "hat":["hat",
    "hatband"]}


def only(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def dup(o, name):
    c = o.copy()
    c.data = o.data.copy()
    c.name = c.data.name = name
    sc.collection.objects.link(c)
    return c


def keep_faces(c, test):
    bm = bmesh.new()
    bm.from_mesh(c.data)
    k = bm.faces.layers.int.get("layer")
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not test(f, k)], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(c.data)
    bm.free()


def fewer(o, share, name):
    c = dup(o, name)
    if share < 1:
        m = c.modifiers.new("fewer", "DECIMATE")
        m.ratio = share
        only(c)
        bpy.ops.object.modifier_apply(modifier="fewer")
    return c


levels = []
for layer, parts in LAYERS.items():
    own = {names.index(p) for p in parts}
    near = dup(whole, "near-"+layer)
    keep_faces(near, lambda f, k:f[k] in own)
    if layer == "jerkin":
        # The shoulder bands stand clear of the sleeve, or it shows through them when he moves.
        bm = bmesh.new()
        bm.from_mesh(near.data)
        lay = bm.faces.layers.int["layer"]
        bm.normal_update()
        band = {v for f in bm.faces if f[lay] == names.index("wings") for v in f.verts}
        way = {v:v.normal.copy() for v in band}
        for v, n in way.items():
            v.co += n*.0045
        bm.to_mesh(near.data)
        bm.free()
    if layer == "doublet":
        import sew_clothes as K
        # The sleeve goes in under the shoulder band: drawn in towards the arm there, so that it never shows through.
        bm = bmesh.new()
        bm.from_mesh(near.data)
        lay = bm.faces.layers.int["layer"]
        bm.normal_update()
        own_ = [v for v in bm.verts if any(f[lay] == names.index("doublet") for f in v.link_faces)]
        P = np.array([v.co for v in own_])
        al, _, _ = K.arm_place([P[:, 0], P[:, 2], -P[:, 1]])
        t = np.clip((.108-al)/.045, 0, 1)
        t = t*t*(3-2*t)*(P[:, 2] > 1.22)*(np.abs(P[:, 0]) > .12)
        way = [v.normal.copy() for v in own_]
        for v, n, s_ in zip(own_, way, t):
            v.co -= n*(.012*float(s_))
        bm.to_mesh(near.data)
        bm.free()
        def under_the_leather(f, k):
            c = f.calc_center_median()
            al, _, _ = K.arm_place([np.array([c.x]), np.array([c.z]), np.array([-c.y])])
            return f[k] != names.index("doublet") or al[0] > .004 or c.z < 1.36
        keep_faces(near, under_the_leather)
    if layer == "skin":
        mid = fewer(near, .3, "mid-"+layer)
        far = fewer(near, .07, "far-"+layer)
    else:
        mid = fewer(near, .32, "mid-"+layer)
        far = fewer(near, .085, "far-"+layer)
    levels += [near, mid, far]
# ---- the hair's picture: strands left, the head's hair right, brows and lashes under it
def image(path, w, h):
    i = bpy.data.images.load(os.path.abspath(path))
    i.scale(w, h)
    i.update()
    a = np.empty(w*h*4, np.float32)
    i.pixels.foreach_get(a)
    return a.reshape(h, w, 4)


def tint(a, c):
    return np.dstack([a[:,:,:3]*np.array(c)[None, None,:]**(1/2.2), a[:,:, 3]])


S = 1024
pic = np.zeros((S, S, 4), np.float32)
pic[:,:,:3] = (.3, .2, .13)
PLACE = {"beard":(0, 512, 1024, 512), "hair":(0, 0, 512, 512), "brows":(512, 256, 512, 256), "lashes":(512,
    0, 512, 256)}
pic[512:,:] = image("strands.png", 1024, 512)
pic[:512,:512] = tint(image("assets/hair/short02/short02_diffuse.png", 512, 512), (.62, .36, .21))
pic[256:512, 512:] = tint(image("assets/eyebrows/eyebrow012/eyebrow012.png", 512, 256), (.75, .52, .38))
lash = [f for f in os.listdir("assets/eyelashes/eyelashes02") if f.endswith(".png")][0]
pic[:256, 512:] = image("assets/eyelashes/eyelashes02/"+lash, 512, 256)
pic[:,:,:3] = np.clip(pic[:,:,:3]*1.34, 0, 1)
# Brows and lashes come black: brown for the brows, darker for the lashes, with their own light and shade kept.
def brown(part, c):
    part[:,:,:3] = np.array(c)[None, None,:]*(.8+1.2*np.clip(part[:,:,:3].mean(2, keepdims=True)/max(1e-3,
        float(part[:,:,:3].max())), 0, 1))


brown(pic[256:512, 512:], (.27, .165, .10))
brown(pic[:256, 512:], (.10, .068, .05))
pic[256:512, 512:, 3] = np.clip(pic[256:512, 512:, 3]*1.05, 0, 1)
im = bpy.data.images.new("hair", S, S, alpha=True, float_buffer=False)
im.alpha_mode = "CHANNEL_PACKED"
im.pixels.foreach_set(pic.ravel().astype(np.float32))
im.update()
im.filepath_raw = MODELS+"/woodcutter-hair.webp"
im.file_format = "WEBP"
im.save(quality=86)
print("hair picture", os.path.getsize(MODELS+"/woodcutter-hair.webp"))


def onto(c, where):
    x, y, w, h = PLACE[where]
    u = c.data.uv_layers[0]
    u.name = "sheet"
    a = np.empty(len(c.data.loops)*2, np.float32)
    u.data.foreach_get("uv", a)
    a = np.clip(a.reshape(-1, 2), .002, .998)
    a = a*np.array([w/S, h/S])+np.array([x/S, y/S])
    u.data.foreach_set("uv", a.ravel().astype(np.float32))


def bare(o, name):
    c = dup(o, name)
    if c.data.shape_keys:
        c.shape_key_clear()
    for m in list(c.modifiers):
        c.modifiers.remove(m)
    return c


hair = bare(bpy.data.objects["Human.short02"], "near-hair")
onto(hair, "hair")
under = dup(hair, "near-hairUnderHat")
keep_faces(under, lambda f, k:f.calc_center_median().z < 1.7)
levels += [hair, fewer(hair, .4, "mid-hair"), fewer(hair, .12, "far-hair"), under, fewer(under, .4,
    "mid-hairUnderHat"), fewer(under, .12, "far-hairUnderHat")]
b = bare(bpy.data.objects["beard"], "near-beard")
onto(b, "beard")


def thinned(o, share, wider, name):
    """Fewer strips, each one wider: strip by strip, never half of one."""
    c = dup(o, name)
    bm = bmesh.new()
    bm.from_mesh(c.data)
    seen = set()
    gone = []
    for f in bm.faces:
        if f in seen:
            continue
        isle = [f]
        seen.add(f)
        for g in isle:
            for e in g.edges:
                for n in e.link_faces:
                    if n not in seen:
                        seen.add(n)
                        isle.append(n)
        if rng.random() > share:
            gone += isle
        else:
            vs = {v for g in isle for v in g.verts}
            mid = sum((v.co for v in vs), mathutils.Vector())/len(vs)
            s_ = max((e.other_vert(v).co-v.co for v in vs for e in v.link_edges if len(e.link_faces) == 1),
                key=lambda d:-d.length)
            side = s_.normalized()
            for v in vs:
                v.co += side*((v.co-mid).dot(side))*(wider-1)
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(c.data)
    bm.free()
    return c


levels += [b, thinned(b, .34, 1.9, "mid-beard"), thinned(b, .09, 3.6, "far-beard")]
br = bare(bpy.data.objects["Human.eyebrow012"], "near-brows")
onto(br, "brows")
la = bare(bpy.data.objects["Human.eyelashes02"], "lashes")
onto(la, "lashes")
only(la)
br.select_set(True)
bpy.context.view_layer.objects.active = br
bpy.ops.object.join()
levels += [br, fewer(br, .4, "mid-brows")]
# ---- bones: only the ones that carry him, turned to face the game's +z
bones = [b_.name for b_ in rig.data.bones]
half = mathutils.Matrix.Rotation(math.pi, 4, "Z")
for o in levels:
    for m in list(o.modifiers):
        o.modifiers.remove(m)
    for g in [g for g in o.vertex_groups if g.name not in bones]:
        o.vertex_groups.remove(g)
    only(o)
    bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
    o.data.transform(half)
    o.data.materials.clear()
    o.data.shade_smooth()
    for a in ("finer", "layer", "own", "stubble"):
        if a in o.data.attributes:
            o.data.attributes.remove(o.data.attributes[a])
    o.parent = None
    o.matrix_world = mathutils.Matrix()
    m = o.modifiers.new("bones", "ARMATURE")
    m.object = rig
    o.parent = rig
rig.data.transform(half)
rig.matrix_world = mathutils.Matrix()
bpy.context.view_layer.update()
joints = {b_.name:{"parent":b_.parent.name if b_.parent else None, "at":[round(float(v), 5)
    for v in (b_.head_local.x, b_.head_local.z, b_.head_local.y)]} for b_ in rig.data.bones}
os.makedirs(os.path.dirname(JOINTS), exist_ok=True)
json.dump(joints, open(JOINTS, "w", encoding="utf8"), indent=2)
bpy.ops.object.select_all(action="DESELECT")
rig.hide_set(False)
rig.select_set(True)
for o in levels:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=MODELS+"/woodcutter.glb", export_format="GLB",
    use_selection=True, export_materials="NONE", export_meshopt_compression_enable=True,
    export_meshopt_extension="EXT_meshopt_compression", export_animations=False, export_skins=True,
    export_all_influences=False, export_attributes=False, export_tangents=False)
total = {}
for o in levels:
    o.data.calc_loop_triangles()
    k, l = o.name.split("-")
    total.setdefault(k, {})[l] = len(o.data.loop_triangles)
for k, v in total.items():
    print(k, sum(n for l, n in v.items() if l not in("linen", "feet", "hair")), v)
print("glb", os.path.getsize(MODELS+"/woodcutter.glb"), "%.0f s"%(time.time()-t0))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath("game.blend"))
