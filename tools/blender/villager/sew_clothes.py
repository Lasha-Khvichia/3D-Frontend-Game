"""His clothes, cut and sewn: every garment knows where its seams and edges run, then is hung as cloth."""
import bpy, bmesh, numpy as np, mathutils, time, os, sys
import cut_solids as W
from cut_solids import skin, trunk, noise, one_noise, points, cut, ease, largest, melt, limb, ellipsoid, length, smooth_table, mesh_of, SHOULDER, ELBOW, WRIST, FORE, down_arm
T = smooth_table


def interp(y, ys, vs):
    return T(np.clip(y, ys[0], ys[-1]), np.array(ys, float), np.array(vs, float))


def snap(o, f, rounds=3):
    """Trims a garment where f > 0 and draws its new edge exactly onto f = 0."""
    p = points(o)
    bad = f(p) > 0
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(bad)[0]], context="VERTS")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    # Corners left hanging by one face make a ragged edge.
    for _ in range(2):
        loose = [v for v in bm.verts if v.is_boundary and len(v.link_faces) == 1]
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.verts.ensure_lookup_table()
    edge = [v for v in bm.verts if v.is_boundary]
    c = np.array([v.co[:] for v in edge]).T
    q = [c[0], c[2], c[1]]
    e = 1e-3
    for _ in range(rounds):
        v = f(q)
        g = [(f([q[j]+(e if j == i else 0) for j in range(3)])-v)/e for i in range(3)]
        n = sum(k*k for k in g)+1e-9
        near = np.abs(v) < .02
        q = [q[i]-np.where(near, v*g[i]/n, 0) for i in range(3)]
    for i, v in enumerate(edge):
        v.co = (q[0][i], q[2][i], q[1][i])
    # Evened out along the edge, so that no two points sit on each other.
    for _ in range(4):
        new = {v:sum(((e_.other_vert(v)).co for e_ in v.link_edges if e_.is_boundary), mathutils.Vector())
            /max(1, sum(e_.is_boundary for e_ in v.link_edges)) for v in edge}
        for v, c_ in new.items():
            v.co = v.co.lerp(c_, .5)
    bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary
        and any(e_.other_vert(v).is_boundary for e_ in v.link_edges)], factor=.5, use_axis_x=True,
        use_axis_y=True, use_axis_z=True)
    bm.to_mesh(o.data)
    bm.free()


def remember(o):
    p = points(o)
    for k, v in zip(("homeX", "homeY", "homeZ"), p):
        o.data.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", v.astype(np.float32))


def home(o):
    out = []
    for k in ("homeX", "homeY", "homeZ"):
        v = np.empty(len(o.data.vertices), np.float32)
        o.data.attributes[k].data.foreach_get("value", v)
        out.append(v.astype(np.float64))
    return out


SEAMS = {}


def finish(o, name, soften=2, levels=2):
    """After hanging: softened a little, made fine, and told where its seams and edges are."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for _ in range(soften):
        bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5,
            use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(o.data)
    bm.free()
    m = o.modifiers.new("fine", "SUBSURF")
    m.levels = levels
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
        bpy.ops.object.modifier_apply(modifier="fine")
    note(o, SEAMS.get(name, []))


def note(o, seams):
    """Writes on every point how far it is from the nearest seam and the nearest edge, and how far along them."""
    p = home(o) if 'homeX' in o.data.attributes else points(o)
    n = len(p[0])
    d = np.full(n, 1.0)
    s = np.zeros(n)
    for f, along, where in seams:
        v = np.abs(f(p))
        on = where(p) & (v < d)
        d = np.where(on, v, d)
        s = np.where(on, along(p), s)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    seen = set()
    at = []
    run = []
    for start in [v for v in bm.verts if v.is_boundary]:
        if start.index in seen:
            continue
        v, r = start, 0.0
        while v is not None:
            seen.add(v.index)
            at.append(v.co.copy())
            run.append(r)
            nxt = None
            for e in v.link_edges:
                w = e.other_vert(v)
                if e.is_boundary and w.index not in seen:
                    nxt = w
                    r += e.calc_length()
                    break
            v = nxt
    tree = mathutils.kdtree.KDTree(max(1, len(at)))
    [tree.insert(c, i) for i, c in enumerate(at)]
    tree.balance()
    ed = np.full(n, 1.0)
    er = np.zeros(n)
    if at:
        for i, v in enumerate(bm.verts):
            c, k, q = tree.find(v.co)
            ed[i] = q
            er[i] = run[k]
    bm.free()
    for name, val in (("seam", d), ("run", s), ("edge", ed), ("erun", er)):
        a = o.data.attributes.get(name) or o.data.attributes.new(name, "FLOAT", "POINT")
        a.data.foreach_set("value", val.astype(np.float32))


angle = lambda p, z0 = 0:np.arctan2(p[0], p[2]-z0)
# ---- the leather jerkin
HEM, WAIST = .835, 1.032


def jerkin_off(y):
    return interp(y, [.8, .86, .93, 1.0, 1.03, 1.06, 1.14, 1.25, 1.36, 1.42, 1.5], [.066, .056, .041, .027,
        .0205, .0215, .0255, .0265, .0235, .0215, .0205])


def jerkin_shape(p):
    y = p[1]
    off = jerkin_off(y)
    high = ease(1.2, 1.38, y)
    body = (trunk(p)-off)*(1-high)+high*melt(.02, trunk(p)-off+.004, skin(p, .02)-.0205)
    # The skirts fall in soft flutes, not as a board.
    return body-.007*(1-ease(.86, 1.0, y))*np.cos(9*angle(p)+.6)


def armhole(p):
    q = [np.abs(p[0]), p[1], p[2]]
    a = SHOULDER+(-.004, .0, 0)
    d = (ELBOW-SHOULDER)/np.linalg.norm(ELBOW-SHOULDER)
    t = sum((q[i]-a[i])*d[i] for i in range(3))
    r = length(*[q[i]-a[i]-t*d[i] for i in range(3)])
    # An egg-shaped hole, deeper in front, its plane leaning in over the shoulder.
    return melt(.02, t-.004, .112-r)


def neckline(p, high=1.492):
    """Over 0 above a slanting line round the root of the neck, lower in front."""
    return p[1]+.24*p[2]-high-.62*np.maximum(np.abs(p[0])-.082, 0)


def jerkin():
    o = mesh_of("jerkin", jerkin_shape, (-.36, .78, -.26), (.36, 1.56, .3), .0085)
    snap(o, lambda p:HEM+.004*np.cos(2*angle(p))-p[1])
    snap(o, lambda p:np.where((p[1] > 1.4) & (np.abs(p[0]) < .24), neckline(p), -.05))
    snap(o, lambda p:np.where(np.abs(p[0]) > .1, armhole(p), -.05))
    snap(o, lambda p:np.where(np.abs(p[0]) > .32, .05, -.05))
    return o


F = lambda p:p[2] > .03
B = lambda p:p[2] < -.02
SEAMS['jerkin'] = [(lambda p:p[1]-WAIST, lambda p:.17*angle(p), lambda p:np.abs(p[1]-WAIST) < .03),
    (lambda p:p[2]+.004+.05*(p[1]-1.1), lambda p:p[1], lambda p:(np.abs(p[0]) > .1) & (p[1] < 1.33)),
    (lambda p:p[2]+.012, lambda p:p[0], lambda p:(p[1] > 1.36) & (np.abs(p[0]) > .05)),
    (lambda p:np.abs(p[0])-(.062+.10*np.maximum(p[1]-1.12, 0)+.05*np.maximum(1.0-p[1], 0)), lambda p:p[1],
    lambda p:B(p) & (p[1] < 1.36)), (lambda p:np.abs(p[0])-(.088+.03*np.maximum(1.0-p[1], 0)),
    lambda p:p[1], lambda p:F(p) & (p[1] < WAIST))]


def jerkin_pins(p):
    y = p[1]
    return np.maximum(np.exp(-((y-WAIST+.004)/.014)**2), np.where(np.abs(p[0]) < .16, ease(1.415, 1.45, y),
        0)*.9)


# ---- the wool doublet: its sleeves are what is seen
def arm_place(p):
    """How far down the arm, how far round it, and how far from its middle."""
    q = [np.abs(p[0]), p[1], p[2]]
    up = (ELBOW-SHOULDER)
    lu = np.linalg.norm(up)
    up = up/lu
    t1 = np.clip(sum((q[i]-SHOULDER[i])*up[i] for i in range(3)), -.05, lu)
    t2 = np.clip(sum((q[i]-ELBOW[i])*FORE[i] for i in range(3)), 0, .4)
    c1 = [SHOULDER[i]+t1*up[i] for i in range(3)]
    c2 = [ELBOW[i]+t2*FORE[i] for i in range(3)]
    d1 = length(*[q[i]-c1[i] for i in range(3)])
    d2 = length(*[q[i]-c2[i] for i in range(3)])
    first = d1 < d2
    along = np.where(first, t1, lu+t2)
    c = [np.where(first, c1[i], c2[i]) for i in range(3)]
    ax = [np.where(first, up[i], FORE[i]) for i in range(3)]
    # Round the arm, from its top: two directions square to it.
    r = [q[i]-c[i] for i in range(3)]
    side = [-ax[2]*0+0, ax[2]*0, 0]
    b1 = [-ax[1], ax[0], 0*ax[0]]
    m = length(b1[0], b1[1])+1e-6
    b1 = [b1[0]/m, b1[1]/m, b1[2]]
    b2 = [ax[1]*b1[2]-ax[2]*b1[1], ax[2]*b1[0]-ax[0]*b1[2], ax[0]*b1[1]-ax[1]*b1[0]]
    return along, np.arctan2(sum(r[i]*b2[i] for i in range(3)), sum(r[i]*b1[i]
        for i in range(3))), np.minimum(d1, d2)


ARM = np.linalg.norm(ELBOW-SHOULDER)+np.linalg.norm(WRIST-ELBOW)


def doublet():
    def shape(p):
        x = np.abs(p[0])
        arm = ease(.19, .27, x)
        al, turn, _ = arm_place(p)
        wide = interp(al, [0, .08, .2, .26, .34, .42, ARM-.03, ARM+.02], [.022, .024, .0225, .0235, .0205,
            .015, .0062, .0048])
        # Cloth gathers inside the bend of the elbow and hangs slack below the arm.
        bend = np.exp(-((al-.262)/.055)**2)*(.35+.65*ease(-.3, .8, np.cos(turn-1.9)))
        wide = wide+.0058*bend*np.cos(al*2*np.pi/.037+1.5*np.cos(turn))+.0042*ease(.03, .1, al)*(1-ease(ARM
            -.09, ARM-.03, al))*np.cos(2*turn+al*23+.8)+.0022*np.cos(5*turn-al*31)*ease(.05, .15, al)*(1
            -ease(ARM-.09, ARM-.03, al))
        return skin(p, .013)-(.0115*(1-arm)+wide*arm)
    o = mesh_of("doublet", shape, (-.6, .9, -.24), (.6, 1.6, .36), .0078)
    wrist = WRIST-FORE*.004
    W.keep(o, lambda p:~((p[1] < 1.2) & (np.abs(p[0]) < .26)))
    snap(o, lambda p:np.where(np.abs(p[0]) > .33, down_arm(p)+.004, -.05))
    snap(o, lambda p:np.where((np.abs(p[0]) < .14) & (p[1] > 1.4), neckline(p, 1.497), -.05))
    snap(o, lambda p:np.where((np.abs(p[0]) < .15) & (p[1] > 1.55), .05, -.05))
    return o


SEAMS['doublet'] = [(lambda p:(np.abs(arm_place(p)[1])-2.55)*.05, lambda p:arm_place(p)[0],
    lambda p:np.abs(p[0]) > .2)]


def doublet_pins(p):
    x = np.abs(p[0])
    al, _, _ = arm_place(p)
    return largest([np.where(x > .3, ease(ARM-.03, ARM-.012, al), 0), np.where(x < .175, 1.0, 0),
        np.where((x >= .175) & (x < .3) & (al < .05), ease(.05, .0, al), 0)])


# ---- breeches, pleated into a waistband and gathered at the knee
def breeches():
    def shape(p):
        y = p[1]
        off = interp(y, [.44, .478, .5, .54, .62, .76, .88, .97, 1.02, 1.06], [.0065, .0068, .014, .031,
            .038, .038, .034, .025, .0145, .011])
        x = np.abs(p[0])
        hip = np.arctan2(p[0], p[2]+.01)
        knee = np.arctan2(x-.152, p[2]-.02)
        fade = ease(.70, .99, y)*(1-ease(1.005, 1.035, y))
        pleats = .0088*fade*np.cos(17*hip+.7*np.sin(3*hip))+.0066*(1-ease(.505, .69, y))*ease(.478, .505,
            y)*np.cos(12*knee+.6*np.sin(2*knee))+.0045*ease(.52, .62, y)*(1-ease(.8, .95, y))*np.cos(3*knee
            +9*y+1)
        gap = x*.9+.25*np.maximum(y-.86, 0)-.004
        return np.maximum(skin(p, .016)-off-pleats, -gap*np.where(y < .9, 1, -1e3))
    o = mesh_of("breeches", shape, (-.33, .42, -.24), (.33, 1.08, .24), .0078)
    snap(o, lambda p:.462-p[1])
    cut(o, ((0, 1.045, 0), (0, 1, 0)))
    W.keep(o, lambda p:np.abs(p[0]) < .31)
    return o


SEAMS['breeches'] = [(lambda p:p[1]-.4925, lambda p:.07*np.arctan2(np.abs(p[0])-.152, p[2]-.02),
    lambda p:np.abs(p[1]-.4925) < .03), (lambda p:p[2]-.004, lambda p:p[1], lambda p:np.abs(p[0]) > .16),
    (lambda p:p[0]-.006, lambda p:p[1], lambda p:F(p) & (p[1] > .84)), (lambda p:p[0], lambda p:p[1],
    lambda p:B(p) & (p[1] > .84))]


def breeches_pins(p):
    return np.maximum(1-ease(.492, .503, p[1]), ease(.985, 1.02, p[1]))


def hose():
    o = mesh_of("hose", lambda p:np.maximum(skin(p, .006)-.0042, .02-np.abs(p[0])), (-.3, .02, -.2), (.3,
        .56, .2), .0078)
    cut(o, ((0, .075, 0), (0, -1, 0)), ((0, .53, 0), (0, 1, 0)))
    return o


SEAMS['hose'] = [(lambda p:np.abs(p[0])-interp(p[1], [.07, .3, .53], [.189, .172, .151]), lambda p:p[1],
    lambda p:p[2] < .0)]


def hose_pins(p):
    return np.maximum(ease(.47, .5, p[1]), 1-ease(.085, .1, p[1]))


# ---- what never comes off: a long linen shirt, and drawers to the knee under it
def shirt():
    def shape(p):
        x = np.abs(p[0])
        arm = ease(.19, .27, x)
        al, turn, _ = arm_place(p)
        wide = interp(al, [0, .08, .2, .3, .4, ARM-.05, ARM-.015, ARM+.02], [.026, .03, .034, .036, .036,
            .03, .006, .0045])
        y = p[1]
        return skin(p, .016)-((1-arm)*interp(y, [.6, .75, .95, 1.1, 1.25, 1.4, 1.5], [.062, .055, .035,
            .026, .02, .013, .009])+arm*wide+.004*(1-arm)*(1-ease(.95, 1.2, y))*np.cos(17*angle(p)))
    o = mesh_of("shirt", shape, (-.6, .6, -.26), (.6, 1.6, .36), .0088)
    wrist = WRIST-FORE*.004
    snap(o, lambda p:np.where(np.abs(p[0]) > .33, down_arm(p)+.004, -.05))
    snap(o, lambda p:np.where((np.abs(p[0]) < .14) & (p[1] > 1.4), neckline(p, 1.497), -.05))
    W.keep(o, lambda p:~((p[1] < .9) & (np.abs(p[0]) > .3)) & ~((p[1] > 1.53) & (np.abs(p[0]) < .2)))
    snap(o, lambda p:.69+.03*np.cos(2*angle(p))-p[1])
    return o


SEAMS['shirt'] = [(lambda p:(np.abs(arm_place(p)[1])-2.55)*.05, lambda p:arm_place(p)[0],
    lambda p:np.abs(p[0]) > .2), (lambda p:p[2]+.004, lambda p:p[1],
    lambda p:(np.abs(p[0]) > .1) & (p[1] < 1.3))]


def shirt_pins(p):
    al, _, _ = arm_place(p)
    x = np.abs(p[0])
    return np.maximum(np.where(x > .3, ease(ARM-.03, ARM-.012, al), 0), np.where(x < .13, ease(1.42, 1.45,
        p[1]), 0))


def drawers():
    def shape(p):
        y = p[1]
        x = np.abs(p[0])
        knee = np.arctan2(x-.152, p[2]-.02)
        off = interp(y, [.5, .56, .7, .85, .97, 1.04], [.016, .018, .019, .017, .01, .0075])
        gap = x*.9+.25*np.maximum(y-.86, 0)-.003
        return np.maximum(skin(p, .014)-off-.0025*np.cos(11*knee)*(1-ease(.6, .8, y)), -gap
            *np.where(y < .88, 1, -1e3))
    o = mesh_of("drawers", shape, (-.3, .48, -.2), (.3, 1.08, .22), .0088)
    cut(o, ((0, .535, 0), (0, -1, 0)), ((0, 1.03, 0), (0, 1, 0)))
    W.keep(o, lambda p:np.abs(p[0]) < .3)
    return o


SEAMS['drawers'] = [(lambda p:p[0], lambda p:p[1], lambda p:p[1] > .84)]


def drawers_pins(p):
    return ease(.985, 1.015, p[1])


# ---- the linen collar, laid flat round the neck and let fall
NECK = (1.503, .024)


def collar():
    """Two points in front, a hand's breadth deep behind, sewn to a band that follows his own neck."""
    n, m = 170, 15
    turn = np.linspace(.13, 2*np.pi-.13, n)
    pts = []
    faces = []
    r0 = np.full(n, .05)
    for _ in range(60):
        q = [r0*np.sin(turn), NECK[0]-.24*r0*np.cos(turn), NECK[1]+r0*np.cos(turn)]
        r0 = r0+.6*(.0062-skin(q, .01))
    for _ in range(6):
        r0[1:-1] = (r0[:-2]+2*r0[1:-1]+r0[2:])/4
    for j in range(m):
        f = j/(m-1)
        for i, t in enumerate(turn):
            a = min(t, 2*np.pi-t)
            deep = .066+.02*np.exp(-((a-.33)/.3)**2)-.006*np.exp(-((a-np.pi)/.9)**2)
            r = r0[i]+f*deep*.86
            fold = .007*np.sin(np.pi*min(1, f*3))*(f < 1/3)
            pts.append((r*np.sin(t), NECK[1]+r*np.cos(t), NECK[0]-.24*r0[i]*np.cos(t)+fold-.52*f*deep))
    faces = [(j*n+i, j*n+i+1, (j+1)*n+i+1, (j+1)*n+i) for j in range(m-1) for i in range(n-1)]
    me = bpy.data.meshes.new("collar")
    me.from_pydata(pts, [], faces)
    o = bpy.data.objects.new("collar", me)
    bpy.context.scene.collection.objects.link(o)
    g = o.data.attributes.new("band", "FLOAT", "POINT")
    g.data.foreach_set("value", [1.0 if k < n else .6 if k < 2*n else 0.0 for k in range(n*m)])
    return o


def collar_pins(p):
    return BAND


ROOM = {"jerkin":(.006, dict(stiff=40, bend=60, mass=.9, apart=.009, frames=28, selfhit=False)),
    "shirt":(.0, dict(stiff=15, bend=5, mass=.25, apart=.003, frames=36, selfhit=False)), "drawers":(.0,
    dict(stiff=15, bend=5, mass=.25, apart=.0028, frames=34)), "doublet":(.022, dict(stiff=30, bend=14,
    mass=.5, frames=30, selfhit=False)), "breeches":(.0, dict(stiff=30, bend=30, mass=.5, frames=30,
    selfhit=False)), "hose":(.02, dict(apart=.0024, bend=.5, frames=34)), "collar":(.0, dict(stiff=20,
    bend=9, mass=.25, apart=.0022, frames=34, selfhit=False))}
if __name__ == "__main__":
    name = sys.argv[-1]
    body = W.open_base()
    o = globals()[name]()
    remember(o)
    BAND = np.array([d.value for d in o.data.attributes['band'].data]) if name == 'collar' else None
    print(name, "cut:", len(o.data.vertices), flush=True)
    if name == "collar":
        with bpy.data.libraries.load(os.path.abspath("jerkin-hung.blend")) as (a, b):
            b.objects = a.objects
        j = b.objects[0]
        bpy.context.scene.collection.objects.link(j)
        j.modifiers.clear()
        j.modifiers.new("hit", "COLLISION")
        j.collision.thickness_outer = .003
        j.collision.cloth_friction = 20
    roomy, k = ROOM[name]
    W.hang(o, body, globals()[name+"_pins"], roomy, **k)
    bpy.data.libraries.write(os.path.abspath(name+"-hung.blend"), {o}, fake_user=True)
    finish(o, name, *{'jerkin':(3, 2)}.get(name, (2, 2)))
    bpy.data.libraries.write(os.path.abspath(name+".blend"), {o}, fake_user=True)
    print("saved", name, len(o.data.vertices), flush=True)
