"""Belt, buckle, purse, knife, buttons, wings and garters: cut to the jerkin as it hangs."""
import bpy, bmesh, numpy as np, mathutils, os, sys
import cut_solids as W, sew_clothes as K
from cut_solids import *
W.leather = K.jerkin_shape


def garter(p):
    """A madder-red garter wound twice under the knee and tied at the outside."""
    ax = np.abs(p[0])
    q = [ax, p[1], p[2]]
    y = p[1]-.4585
    s = skin(p, .008)-.0062
    band = np.maximum(np.abs(s-.0008*np.cos(y*900))-.0014, np.abs(y+.004*np.sin(2*np.arctan2(ax-.152, p[2]
        -.02)))-.0095)
    knot = ellipsoid(q, (.2065, .459, .02), (.007, .0095, .011))
    tail = np.minimum(limb(q, (.209, .455, .017), (.215, .405, .012), .0055, .0045, .4), limb(q, (.209,
        .455, .024), (.214, .42, .036), .0055, .0045, .4))
    loop = np.minimum(ellipsoid(q, (.211, .466, .034), (.004, .007, .013)), ellipsoid(q, (.211, .466, .004),
        (.004, .007, .013)))
    return melt(.003, band, knot, tail, loop)


def link(name, pts, faces, look):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in pts], [], faces)
    me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    o["look"] = look
    bpy.context.scene.collection.objects.link(o)
    return o


def load(n):
    with bpy.data.libraries.load(os.path.abspath(n+".blend")) as (a, b):
        b.objects = a.objects
    bpy.context.scene.collection.objects.link(b.objects[0])
    return b.objects[0]


ROWS = [1.066+.0305*k for k in range(12)]


def buttons(jerkin):
    t = mathutils.bvhtree.BVHTree.FromObject(jerkin, bpy.context.evaluated_depsgraph_get())
    pts, faces = [], []
    prof = [(0, .0036), (.0026, .0034), (.0046, .0025), (.0058, .0009), (.0056, -.0004), (.0032, -.0012)]
    for y in ROWS:
        hit, n, _, _ = t.ray_cast(mathutils.Vector((.003, .5, y)), mathutils.Vector((0, -1, 0)))
        if hit is None:
            continue
        if n.y < 0:
            n = -n
        u = n.cross(mathutils.Vector((0, 0, 1))).normalized()
        v = n.cross(u)
        base = len(pts)
        k = 14
        for r, h in prof[1:]:
            for i in range(k):
                a = 2*np.pi*i/k
                pts.append(hit+u*(r*np.cos(a))+v*(r*np.sin(a))+n*(h+.0016))
        pts.append(hit+n*(prof[0][1]+.0016))
        top = len(pts)-1
        for i in range(k):
            faces.append((top, base+i, base+(i+1)%k))
        for j in range(len(prof)-2):
            for i in range(k):
                faces.append((base+j*k+i, base+(j+1)*k+i, base+(j+1)*k+(i+1)%k, base+j*k+(i+1)%k))
    return link("buttons", pts, faces, "horn")


def wings(jerkin):
    """A stiff double band over each armhole, narrowing to nothing below it."""
    bm = bmesh.new()
    bm.from_mesh(jerkin.data)
    bm.verts.ensure_lookup_table()
    edge = [v for v in bm.verts if v.is_boundary and abs(v.co.x) > .12 and 1.0 < v.co.z < 1.5]
    pts, faces = [], []
    d = (ELBOW-SHOULDER)/np.linalg.norm(ELBOW-SHOULDER)
    for side in (1, -1):
        own = [v for v in edge if v.co.x*side > 0]
        own_set = set(own)
        start = min(own, key=lambda v:v.co.z)
        order = [start]
        seen = {start}
        while True:
            nxt = [e.other_vert(order[-1]) for e in order[-1].link_edges if e.is_boundary]
            nxt = [v for v in nxt if v in own_set and v not in seen]
            if not nxt:
                break
            order.append(nxt[0])
            seen.add(nxt[0])
        c = np.array([v.co[:] for v in order])
        for _ in range(3):
            c = (np.roll(c, 1, 0)+2*c+np.roll(c, -1, 0))/4
        mid = c.mean(0)
        arm = np.array((d[0]*side, d[2], d[1]))
        out = c-mid
        out -= np.outer(out@arm, arm)
        out /= np.linalg.norm(out, axis=1)[:, None]
        h = c[:, 2]
        share = np.clip((h-(h.min()+.18*(h.max()-h.min())))/(.35*(h.max()-h.min())), 0, 1)
        share = share*share*(3-2*share)
        m = len(c)
        base = len(pts)
        rows = 6
        for j in range(rows):
            f = j/(rows-1)
            prof = .0042*np.sin(np.pi*(.25+.6*f))
            pts += list(c-arm*.006+np.outer(share*.036*f+.006*f, arm)+out*(.0026+prof*share[:, None]-.0045*f
                *(share[:, None])))
        for j in range(rows-1):
            for i in range(m):
                faces.append((base+j*m+i, base+j*m+(i+1)%m, base+(j+1)*m+(i+1)%m, base+(j+1)*m+i))
    bm.free()
    o = link("wings", pts, faces, "jerkin")
    K.remember(o)
    K.finish(o, 'wings', 0, 2)
    return o


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    W.STIFF["garters"] = (garter, (-.23, .39, -.08), (.23, .49, .13), .0013, "garter")
    for n in ("belt", "buckle", "purse", "sheath", "knife", "garters", "shoes", "cuffs", "hat", "hatband"):
        o, m = W.stiff(n)
        o["look"] = m
        bpy.data.libraries.write(os.path.abspath(n+".blend"), {o}, fake_user=True)
    j = load("jerkin-hung")
    bpy.context.view_layer.update()
    for o in (buttons(j), wings(j)):
        bpy.data.libraries.write(os.path.abspath(o.name+".blend"), {o}, fake_user=True)
        print("saved", o.name, len(o.data.vertices))
