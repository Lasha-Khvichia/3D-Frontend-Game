"""His skin weathered, his brows and beard grown as strips of painted strands. Works in the man's own frame: front is -Y."""
import bpy, numpy as np, os, math
rng = np.random.default_rng(1600)
A = os.path.abspath("assets")
bpy.ops.wm.open_mainfile(filepath="face.blend")
h = bpy.data.objects["Human"]
sc = bpy.context.scene
ease = lambda a, b, v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a), 0, 1))


def region(u, y, z):
    """How thick the beard is at a point of the face, and how long: u out from the middle, y up, z forward."""
    cheek = 1.5665+.052*np.clip((u-.03)/.038, 0, 1)**1.55
    below = 1-ease(-.004, .004, y-cheek)
    lips = ease(.8, 1.15, np.sqrt((u/.0275)**2+((y-1.5605)/.0088)**2))
    back = ease(.018, .034, z+.45*np.clip(y-1.6, 0, 1))
    neck = ease(1.499, 1.512, y+.10*(.09-np.clip(z, 0, .09))*0)*ease(.035, .06, z+np.clip(y-1.535, 0, .03)
        *2)
    side = ease(1.645, 1.63, y)
    jaw = below*lips*back*neck*side
    lip = (1-ease(.034, .04, u))*ease(1.5665, 1.569, y)*(1-ease(1.5745, 1.577, y+.08*u))*ease(.12, .13, z)
    thick = np.maximum(jaw*(.65+.35*ease(.066, .05, u)), lip)
    long = .0065+.0215*(1-ease(.012, .045, u))*(1-ease(1.535, 1.556, y))+.0095*(1-ease(1.55, 1.585,
        y))*ease(.02, .05, u)*0.9
    long = np.where(lip > .1, .0175, long)
    return thick, long, lip


dg = bpy.context.evaluated_depsgraph_get()
m = h.evaluated_get(dg).to_mesh()
m.calc_loop_triangles()
V = np.array([v.co[:] for v in m.vertices])
N = np.array([v.normal[:] for v in m.vertices])
T = np.array([t.vertices[:] for t in m.loop_triangles])
c = V[T].mean(1)
T = T[(c[:, 2] > 1.48) & (c[:, 2] < 1.66)]
a, b, c = (V[T[:, i]] for i in range(3))
area = np.linalg.norm(np.cross(b-a, c-a), axis=1)/2


def grow(name, want, where, spread):
    r = rng.random((want, 2))
    r = np.where(r.sum(1, keepdims=True) > 1, 1-r, r)
    t = rng.choice(len(T), want, p=area/area.sum())
    w = np.c_[1-r.sum(1), r]
    P = (V[T[t]]*w[:,:, None]).sum(1)
    n = (N[T[t]]*w[:,:, None]).sum(1)
    n /= np.linalg.norm(n, axis=1)[:, None]
    return P, n


def strips(P, n, D, L, W, lift, segments, column):
    """One strip of `segments` quads for each root, bending from the way the skin faces to the way it is combed."""
    pts, faces, uvs, nor = [], [], [], []
    for p, nn, d, l, w, k, col in zip(P, n, D, L, W, lift, column):
        s = np.cross(d, nn)
        s /= np.linalg.norm(s)
        at = p-nn*.0016
        base = len(pts)
        for i in range(segments+1):
            f = i/segments
            pts += [at-s*w/2*(1-.25*f), at+s*w/2*(1-.25*f)]
            q = nn*k*(1-f)**1.3+d*(1-.15*k*(1-f))
            q /= np.linalg.norm(q)
            at = at+q*l/segments
            nor += [nn+.25*s*-1, nn+.25*s]
        for i in range(segments):
            o = base+2*i
            faces.append((o, o+1, o+3, o+2))
            v0, v1 = 1-i/segments, 1-(i+1)/segments
            uvs += [(col, v0), (col+1, v0), (col+1, v1), (col, v1)]
    return pts, faces, uvs, nor


COLUMNS = 8


def strand_picture(path, w=1024, hh=512):
    """Six locks side by side, roots at the top: brown strands, a few gone grey, each one thinning to nothing."""
    rgb = np.zeros((hh, w, 3))
    alpha = np.zeros((hh, w))
    cw = w//COLUMNS
    y = np.arange(hh)[:, None]
    xs = np.arange(w)[None,:]
    for col in range(COLUMNS):
        for k in range(80 if col < COLUMNS-2 else 17):
            x0 = cw*(col+.5)+rng.normal(0, .2)*cw*.95
            x0 = np.clip(x0, cw*(col+.07), cw*(col+.93))
            end = hh*np.clip(rng.normal(.82, .16), .3, 1.0)
            f = y/hh
            lean = (x0-cw*(col+.5))*-.3+rng.normal(0, 5)
            x = x0+lean*f**1.5+rng.normal(0, 2.6)*np.sin(f*rng.uniform(4, 9)+rng.uniform(0, 6))
            start = hh*rng.uniform(0, .13)
            wide = (1.5 if col < COLUMNS-2 else 2.6)*(1-np.clip(f*hh/end, 0, 1))**.6
            cover = np.clip(wide+.5-np.abs(xs-x), 0, 1)*(y < end)*np.clip((y-start)/14, 0, 1)
            cover[:,:cw*col] = 0
            cover[:, cw*(col+1):] = 0
            tone = np.array([.125, .066, .034])*rng.uniform(.45,
                1.5) if rng.random() > .13 else np.array([.36, .31, .26])*rng.uniform(.7, 1.1)
            tone = tone*(.55+.6*f[:,:, None]**.7)
            rgb = rgb*(1-cover[:,:, None])+tone*cover[:,:, None]
            alpha = np.maximum(alpha, cover)
    # Colour carried out past the edges, or every strand gets a dark rim.
    fill = rgb.copy()
    have = alpha > .02
    for _ in range(12):
        s = sum(np.roll(fill*have[:,:, None], d, ax) for d, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1)))
        k = sum(np.roll(have.astype(float), d, ax) for d, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1)))
        new = (~have) & (k > 0)
        fill[new] = (s/np.maximum(k, 1)[:,:, None])[new]
        have = have | new
    rgb = np.where(alpha[:,:, None] > .02, rgb/np.maximum(1, 1), fill)
    fill[~have] = (.08, .045, .025)
    rgb = np.where(have[:,:, None], np.where(alpha[:,:, None] > .02, rgb, fill), fill)
    im = bpy.data.images.new("strands", w, hh, alpha=True, float_buffer=False)
    srgb = np.where(rgb <= .0031308, rgb*12.92, 1.055*np.clip(rgb, 0, 1)**(1/2.4)-.055)
    im.pixels = np.dstack([srgb, alpha])[::-1].astype(np.float32).ravel()
    im.filepath_raw = path
    im.file_format = "PNG"
    im.save()
    return im


picture = strand_picture(os.path.abspath("strands.png"))


def made(name, parts):
    pts, faces, uvs, nor = [], [], [], []
    for p, f, u, n in parts:
        o = len(pts)
        pts += p
        faces += [tuple(i+o for i in q) for q in f]
        uvs += u
        nor += n
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in pts], [], faces)
    l = me.uv_layers.new(name="uv")
    l.data.foreach_set("uv", np.array([(u/COLUMNS, v) for u, v in uvs], np.float32).ravel())
    me.shade_smooth()
    n = np.array(nor)
    n /= np.linalg.norm(n, axis=1)[:, None]
    me.normals_split_custom_set_from_vertices([tuple(q) for q in n])
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    print(name, len(faces), "quads")
    return o


P, n = grow("beard", 26000, None, 0)
u, y, z = np.abs(P[:, 0]), P[:, 2], -P[:, 1]
thick, long, lip = region(u, y, z)
keep = rng.random(len(P)) < thick*np.where(lip > .1, .42, np.where(long < .0105, .36, .1))
P, n, long, lip, u = P[keep], n[keep], long[keep], lip[keep], u[keep]
q = len(P)
down = np.tile((0., 0., -1.), (q, 1))
out = np.sign(P[:, 0])[:, None]*np.array([[1., 0, 0]])
D = np.where(lip[:, None] > .1, down*.75+out*(.25+22*u[:, None]).clip(0, 1.1)+n*.18, down+n*.22+out*-.12
    *np.clip(u[:, None]/.05, 0, 1))
D += rng.normal(0, .13, D.shape)
D /= np.linalg.norm(D, axis=1)[:, None]
wide = np.where(long < .0105, rng.uniform(.0036, .0056, q), rng.uniform(.006, .0095, q))
lift = np.where(lip > .1, .5, np.where(long < .0105, .17, .6))*rng.uniform(.7, 1.2, q)
L_ = long*rng.uniform(.7, 1.3, q)
short = long < .0105
K = np.where(short, rng.integers(COLUMNS-2, COLUMNS, q), rng.integers(0, COLUMNS-2, q))
pick = lambda w:(P[w], n[w], D[w], L_[w], wide[w], lift[w])
beard = made("beard", [strips(*pick(~short), 2, K[~short]), strips(*pick(short), 1, K[short])])
# Brows: short strands lying outward along the bone.
P, n = grow("brows", 60000, None, 0)
u, y, z = np.abs(P[:, 0]), P[:, 2], -P[:, 1]
line = 1.6385+.0045*np.sin(np.clip((u-.012)/.05, 0, 1)*2.5)-.05*np.clip(u-.045, 0, 1)
on = (u > .0125) & (u < .057) & (np.abs(y-line) < .0040-.035*np.clip(u-.04, 0, 1)) & (z > .09)
on &= rng.random(len(P)) < .4
P, n, u = P[on], n[on], u[on]
q = len(P)
print("brow strips", q)
D = np.sign(P[:, 0])[:, None]*np.array([[1., 0.25, 0]])+np.array([[0, 0, .55]])*(1-np.clip((u[:, None]-.012)
    /.02, 0, 1))+np.array([[0, 0, -.18]])+rng.normal(0, .12, (q, 3))
D -= n*(D*n).sum(1)[:, None]*.9
D /= np.linalg.norm(D, axis=1)[:, None]
brows = made("brows", [strips(P, n, D, rng.uniform(.0065, .0105, q), rng.uniform(.0035, .005, q),
    rng.uniform(.18, .34, q), 1, rng.integers(COLUMNS-2, COLUMNS, q))])
hairy = bpy.data.materials.new("strands")
nt = hairy.node_tree
t = nt.nodes.new("ShaderNodeTexImage")
t.image = picture
b = nt.nodes["Principled BSDF"]
nt.links.new(t.outputs[0], b.inputs["Base Color"])
nt.links.new(t.outputs[1], b.inputs["Alpha"])
b.inputs["Roughness"].default_value = .75
b.inputs["Specular IOR Level"].default_value = .12
beard.data.materials.append(hairy)
bpy.data.objects.remove(brows)
# Skin.
now = h.shape_key_add(name='now', from_mix=True)
U = np.array([v.co[:] for v in now.data])
h.shape_key_remove(now)
th, _, _ = region(np.abs(U[:, 0]), U[:, 2], -U[:, 1])
th[(U[:, 2] < 1.49) | (U[:, 2] > 1.66)] = 0
at = h.data.attributes.new("stubble", "FLOAT", "POINT")
at.data.foreach_set("value", th.astype(np.float32))
sk = h.data.materials[0]
nt = sk.node_tree
N_ = nt.nodes
L = nt.links
b = N_["Principled BSDF"]
mid = next(x for x in N_ if x.type == "TEX_IMAGE")
old = N_.new("ShaderNodeTexImage")
od = A+"/skins/old_caucasian_male/"
old.image = bpy.data.images.load(od+next(f for f in os.listdir(od) if f.endswith("diffuse.png")))


def node(k, ins=None, **s):
    x = N_.new(k)
    for a_, v in s.items():
        setattr(x, a_, v)
    for a_, v in (ins or {}).items():
        if isinstance(v, bpy.types.NodeSocket):
            L.new(v, x.inputs[a_])
        else:
            x.inputs[a_].default_value = v
    return x


def mix(f, a_, b_, kind="MIX"):
    return node("ShaderNodeMix", {0:f, 6:a_, 7:b_}, data_type="RGBA", blend_type=kind).outputs[2]


place = node("ShaderNodeTexCoord").outputs["Object"]


def spot(at, r):
    m_ = node("ShaderNodeVectorMath", {0:place}, operation="ABSOLUTE").outputs[0]
    d = node("ShaderNodeVectorMath", {0:m_, 1:at}, operation="DISTANCE").outputs["Value"]
    return node("ShaderNodeMapRange", {"Value":d, "From Min":r, "From Max":0.0},
        interpolation_type="SMOOTHSTEP").outputs[0]


math_ = lambda op, a_, b_:node("ShaderNodeMath", {0:a_, 1:b_}, operation=op).outputs[0]
noise = lambda s, d = 4:node("ShaderNodeTexNoise", {"Vector":place, "Scale":s, "Detail":d,
    "Roughness":.65}).outputs[0]
col = mix(.42, mid.outputs[0], old.outputs[0])
col = mix(1.0, col, (.80, .63, .52, 1), "MULTIPLY")
col = mix(math_("MULTIPLY", noise(75), .35), col, (.36, .17, .105, 1))
for at_, r, s in (((0, .171, 1.585), .03, .55), ((.047, .13, 1.598), .032, .42), ((.076, .0, 1.62), .035,
    .4), ((0, .14, 1.665), .05, .22)):
    col = mix(math_("MULTIPLY", spot(at_, r), math_("MULTIPLY", s, math_("ADD", .5, noise(40)))), col, (.47,
        .13, .085, 1))
st = node("ShaderNodeAttribute", attribute_name="stubble").outputs["Fac"]
dots = node("ShaderNodeMapRange", {"Value":noise(1500, 2), "From Min":.38, "From Max":.58}).outputs[0]
col = mix(math_("MULTIPLY", st, math_("ADD", .45, math_("MULTIPLY", dots, .4))), col, (.075, .043, .027, 1))
L.new(col, b.inputs["Base Color"])
bump = node("ShaderNodeBump", {"Height":math_("ADD", math_("MULTIPLY", noise(700, 2), .25), noise(130, 4)),
    "Strength":.16, "Distance":.0012})
L.new(bump.outputs[0], b.inputs["Normal"])
b.inputs["Roughness"].default_value = .58
b.inputs["Specular IOR Level"].default_value = .35
# Grey-green eyes.
eye = bpy.data.objects["Human.high-poly"]
for m_ in eye.data.materials:
    for x in m_.node_tree.nodes:
        if x.type == "TEX_IMAGE" and x.image:
            print("eye image", x.image.name)
            g = [f for f in os.listdir(A+"/eyes/materials") if f.endswith(".png")]
            print(g)
            x.image = bpy.data.images.load(A+"/eyes/materials/"+("brownlight_eye.png"))


def locks(name, file, tint):
    m_ = bpy.data.materials.new(name)
    nt = m_.node_tree
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(os.path.join(A, file))
    x = nt.nodes.new("ShaderNodeMix")
    x.data_type = "RGBA"
    x.blend_type = "MULTIPLY"
    x.inputs[0].default_value = 1
    x.inputs[7].default_value = (*tint, 1)
    nt.links.new(t.outputs[0], x.inputs[6])
    b = nt.nodes["Principled BSDF"]
    nt.links.new(x.outputs[2], b.inputs["Base Color"])
    nt.links.new(t.outputs[1], b.inputs["Alpha"])
    b.inputs["Roughness"].default_value = .7
    b.inputs["Specular IOR Level"].default_value = .15
    return m_


for o, f, tint in (("Human.short02", "hair/short02/short02_diffuse.png", (.62, .36, .21)),
    ("Human.eyebrow012", "eyebrows/eyebrow012/eyebrow012.png", (.75, .52, .38))):
    d = bpy.data.objects[o].data
    d.materials.clear()
    d.materials.append(locks(o, f, tint))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath("groomed.blend"))
