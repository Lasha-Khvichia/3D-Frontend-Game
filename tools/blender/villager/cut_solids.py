"""Clothes cut from the distance to his skin, then hung as cloth. Points are the game's: x right, y up, z forward."""
import bpy, bmesh, numpy as np, sys, time
from sculpt_fields import mesh_of, melt, carve, limb, ellipsoid, length, smooth_table
_f = np.load("body_sdf.npz")
SDF, LOW, VOX = _f["sdf"], _f["low"], float(_f["voxel"])


def largest(parts):
    out = parts[0]
    for part in parts[1:]:
        out = np.maximum(out, part)
    return out


def blur(a, metres):
    r = max(1, int(round(metres/VOX/1.7)))
    n = 2*r+1
    for _ in range(3):
        for ax in range(3):
            c = np.cumsum(np.pad(a, [(r+1, r) if i == ax else (0, 0) for i in range(3)], mode="edge"),
                axis=ax, dtype=np.float64)
            hi = np.take(c, np.arange(n, c.shape[ax]), axis=ax)
            lo = np.take(c, np.arange(0, c.shape[ax]-n), axis=ax)
            a = ((hi-lo)/n).astype(np.float32)
    return a


FIELDS = {0:SDF}


def skin(p, soft=0):
    """Metres from his skin, or from his skin with its small shapes smoothed over `soft` metres."""
    if soft not in FIELDS:
        FIELDS[soft] = blur(SDF, soft)
    a = FIELDS[soft]
    q = [(np.asarray(p[i], np.float32)-LOW[i])/VOX for i in range(3)]
    i = [np.clip(np.floor(q[k]).astype(np.int32), 0, a.shape[k]-2) for k in range(3)]
    f = [np.clip(q[k]-i[k], 0, 1) for k in range(3)]
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                out = out+a[i[0]+dx, i[1]+dy, i[2]+dz]*(f[0] if dx else 1-f[0])*(f[1] if dy else 1
                    -f[1])*(f[2] if dz else 1-f[2])
    return out


ELBOW, WRIST = np.array((.355, 1.208, .02)), np.array((.483, 1.087, .199))
SHOULDER = np.array((.19, 1.393, .017))
FORE = (WRIST-ELBOW)/np.linalg.norm(WRIST-ELBOW)


def down_arm(p):
    """Metres past the wrist, along the forearm."""
    return (np.abs(p[0])-WRIST[0])*FORE[0]+(p[1]-WRIST[1])*FORE[1]+(p[2]-WRIST[2])*FORE[2]


def points(o):
    c = np.empty(len(o.data.vertices)*3, np.float64)
    o.data.vertices.foreach_get("co", c)
    c = c.reshape(-1, 3)
    return [c[:, 0], c[:, 2], c[:, 1]]


def keep(o, inside):
    """Cuts away every point where `inside` is false: what is left has open edges, as cloth does."""
    out = ~inside(points(o))
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(out)[0]], context="VERTS")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(o.data)
    bm.free()


def cut(o, *planes):
    """Cuts a garment along flat lines, each a point and the way that is thrown away."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for (x, y, z), (a, b, c) in planes:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=(x, z, y),
            plane_no=(a, c, b), clear_outer=True, dist=1e-5)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0012)
    bm.to_mesh(o.data)
    bm.free()


def hang(o, body, pinned, roomy, frames=45, stiff=12, bend=.6, mass=.35, apart=.004, pressure=0,
    selfhit=True):
    """Lets a garment fall: `roomy` is how much more cloth there is than the shape needs."""
    t = time.time()
    g = o.vertex_groups.new(name="pin")
    w = pinned(points(o))
    for lo in np.arange(.1, 1.01, .1):
        idx = np.nonzero(np.round(w, 1) == round(lo, 1))[0]
        if len(idx):
            g.add(idx.tolist(), float(lo), "REPLACE")
    if not any(m.type == "COLLISION" for m in body.modifiers):
        body.modifiers.new("hit", "COLLISION")
    body.collision.thickness_outer = apart
    body.collision.cloth_friction = 12
    m = o.modifiers.new("cloth", "CLOTH")
    s = m.settings
    s.quality = 7
    s.mass = mass
    s.tension_stiffness = s.compression_stiffness = stiff
    s.shear_stiffness = stiff*.4
    s.bending_stiffness = bend
    s.air_damping = 2
    s.vertex_group_mass = "pin"
    s.shrink_min = -roomy
    s.tension_damping = s.compression_damping = 8
    if pressure:
        s.use_pressure = True
        s.uniform_pressure_force = pressure
    c = m.collision_settings
    c.distance_min = apart
    c.use_self_collision = selfhit
    c.self_distance_min = apart*.9
    c.collision_quality = 3
    m.point_cache.frame_start = 1
    m.point_cache.frame_end = frames
    sc = bpy.context.scene
    sc.frame_start = 1
    sc.frame_end = frames
    for f in range(1, frames+1):
        sc.frame_set(f)
        if f%5 == 0:
            print(o.name, f, f"{time.time()-t:.0f} s", flush=True)
    dg = bpy.context.evaluated_depsgraph_get()
    done = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    o.modifiers.clear()
    old = o.data
    o.data = done
    sc.frame_set(1)
    o.data.shade_smooth()
    print(f"{o.name}: {len(done.vertices)} points hung in {time.time()-t:.1f} s", flush=True)


ease = lambda a, b, v: np.clip((v-a)/(b-a), 0, 1)**2*(3-2*np.clip((v-a)/(b-a), 0, 1))


def open_base():
    bpy.ops.wm.open_mainfile(filepath="base.blend")
    return bpy.data.objects["Human"]


LATTICE = {}


def one_noise(p, scale, seed):
    """Random values a `scale` apart, eased between: no two places alike, unlike a sum of waves."""
    if seed not in LATTICE:
        LATTICE[seed] = np.random.default_rng(seed).uniform(-1, 1, (32, 32, 32)).astype(np.float32)
    a = LATTICE[seed]
    q = [np.asarray(p[i], np.float32)/scale+5.3*i+40 for i in range(3)]
    i = [np.floor(v).astype(np.int32) for v in q]
    f = [v-k for v, k in zip(q, i)]
    f = [t*t*(3-2*t) for t in f]
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                out = out+a[(i[0]+dx)%32, (i[1]+dy)%32, (i[2]+dz)%32]*(f[0] if dx else 1-f[0])*(f[1] if dy
                    else 1-f[1])*(f[2] if dz else 1-f[2])
    return out


def noise(p, scale, seed=0):
    return one_noise(p, scale, seed)+.5*one_noise(p, scale/2.1, seed+50)+.25*one_noise(p, scale/4.3, seed
        +90)


def trunk(p):
    """His trunk with every small shape smoothed off, arms left out of it: what stiff leather lies on."""
    return skin(p, .05)


def arm_line(p, r):
    q = [np.abs(p[0]), p[1], p[2]]
    return limb(q, SHOULDER+(.036, -.024, 0), SHOULDER+.8*(ELBOW-SHOULDER), r, r)


def leather(p):
    """Metres from the jerkin's outer face. Close over the shoulders, off the belly, swinging out below the belt."""
    x, y, z = p
    off = smooth_table(np.clip(y, .8, 1.5), np.array([.8, .88, .96, 1.03, 1.12, 1.25, 1.36, 1.42, 1.5]),
        np.array([.055, .047, .035, .0235, .028, .0285, .028, .028, .027]))
    high = ease(1.22, 1.36, y)
    body = (trunk(p)-off)*(1-high)+high*melt(.02, trunk(p)-off, skin(p, .022)-.0235)
    crease = np.exp(-((y-1.082)/.034)**2)*.0042*one_noise([x, y*2.6, z], .055, 5)+np.exp(-((np.abs(x)-.15)
        /.04)**2-((y-1.29)/.07)**2)*.0035*one_noise([x+y, y*2, z-y], .045, 6)
    return body+.0019*noise(p, .12, 3)+crease


def belt(p):
    x, y, z = p
    band = y-1.028+.035*x+.05*z
    ring = leather(p)-.0042
    strap = np.maximum(np.abs(ring)-.0024, np.abs(band)-.0165)
    tail = largest([np.abs(ring-.0035+.05*np.maximum(-(x+.03), 0)*0)-.0021, np.abs(band+.22*(x+.05))-.0145,
        x+.02, -(x+.105), -z])
    return np.minimum(-melt(.003, -strap, -(np.abs(band)-.0165)), tail)


def buckle(p):
    x, y, z = p
    band = y-1.028+.035*x+.05*z
    ring = leather(p)-.0085
    ox = np.abs(x)-.0175
    oy = np.abs(band)-.019
    frame = length(np.maximum(ox, oy)+.1*np.minimum(ox, oy)*0, ring)-.0029
    bar = length(np.maximum(np.abs(band)-.002, 0)*0+np.maximum(np.abs(x+.002)-.019, 0), band, ring
        -.0025)-.0021
    return np.minimum(frame, bar)


PURSE = (.158, .945, .152)


def purse(p):
    """A leather purse with a drawstring, hanging at the right hip, and a knife in its sheath behind it."""
    c = PURSE
    q = [p[0]-c[0], p[1]-c[1], p[2]-c[2]]
    a = .95
    f = [q[0]*np.cos(a)-q[2]*np.sin(a), q[1], q[0]*np.sin(a)+q[2]*np.cos(a)]
    turn = np.arctan2(f[0], f[2])
    neck = np.exp(-((f[1]-.043)/.012)**2)
    bag = ellipsoid(f, (0, -.004, 0), (.041, .046, .024))+.0016*np.sin(9*turn+1)*ease(0, .045, f[1])
    throat = limb(f, (0, .03, 0), (0, .058, 0), .017, .022, .7)+.0022*np.sin(11*turn)
    cord = np.maximum(np.abs(length(f[0], f[2]/.72)-.0195)-.0022, np.abs(f[1]-.042)-.0028)
    loop = limb(f, (0, .05, -.004), (0, .095, -.012), .0045, .0045)
    return melt(.004, melt(.012, bag+.006*neck*0, throat), cord, loop)


def sheath(p):
    a, b = np.array((.198, 1.0, -.02)), np.array((.222, .79, -.045))
    return limb(p, a+np.array((.024, 0, 0)), b+np.array((.034, 0, 0)), .0165, .007, 1.0)


def knife(p):
    return melt(.003, limb(p, (.22, 1.005, -.019), (.212, 1.085, -.012), .0105, .0125), ellipsoid(p, (.211,
        1.09, -.0115), (.0135, .0085, .0135)))


FOOT = np.array((.189, .071, .012))


def shoe(p):
    """A low leather shoe with two latchets tied over the tongue, its sole worn."""
    ax = np.abs(p[0])
    q = [ax, p[1], p[2]]
    y = p[1]
    # The toes of the foot under it are filled in: a shoe has one toe.
    fill = melt(.03, limb(q, (.19, .036, -.03), (.196, .034, .13), .034, .040), ellipsoid(q, (.193, .03,
        .168), (.043, .028, .05)))
    foot = melt(.03, skin(p, .016)-.0085, fill)
    foot = foot+.0011*noise(p, .05, 11)+.0022*np.exp(-((p[2]-.115)/.02)**2)*np.sin(260*p[2]+2*ax
        *40)*ease(.03, .06, y)
    top = .088+.03*ease(.02, -.05, p[2])+.022*np.exp(-((p[2]-.045)/.028)**2)
    upper = np.maximum(np.maximum(foot, y-top), .012-y)
    upper = np.maximum(upper, -(np.maximum(foot+.0035, top-.03-y)))
    sole = np.maximum(foot-.0055, np.abs(y-.0075)-.0065)
    heel = largest([foot-.004, np.abs(y-.0035)-.0035, p[2]+.012])
    latch = np.maximum(np.abs(foot-.0022)-.0022, np.abs(y-.071-.55*np.abs(p[2]-.052)*np.where(p[2] < .052,
        -1, -1))-.0085)
    latch = np.maximum(latch, -(p[2]+.05))
    knot = ellipsoid(q, (.189, .093, .062), (.011, .006, .0075))
    return np.minimum(melt(.002, upper, latch, knot), np.minimum(sole, heel))


def cuffs(p):
    d = down_arm(p)
    q = [np.abs(p[0])-WRIST[0], p[1]-WRIST[1], p[2]-WRIST[2]]
    r = length(*[q[i]-d*FORE[i] for i in range(3)])
    turn = np.arctan2(q[1]+.3*q[0], q[2])
    sheet = r-(.033+.1*ease(-.03, .03, d)*.11+.0016*np.sin(7*turn+1)+.0011*np.sin(13*turn))
    return np.maximum(np.abs(sheet)-.0018, np.abs(d+.006+.003*np.sin(3*turn))
        -.021)*np.where(np.abs(p[0]) > .3, 1, 1)


HAT = (0, 1.674, .058)


def hat_frame(p):
    x, y, z = p[0]-HAT[0], p[1]-HAT[1], p[2]-HAT[2]
    # Pushed back a little and down over one ear.
    return x, y-.13*z+.06*x, z


def hat(p):
    """A countryman's felt hat, old and rained on: a round soft crown, and a brim that has lost its line."""
    x, y, z = hat_frame(p)
    turn = np.arctan2(x, z)
    r = length(x, z*.92)
    out = np.maximum(r-.1, 0)
    wave = .006*np.sin(2*turn+.7)+.0035*np.sin(3*turn+2.2)+.0015*np.sin(7*turn+1)
    level = wave*ease(.095, .16, r)-.3*out*(1+.5*np.sin(turn+2.6))*(.55+.45*np.abs(np.sin(turn)))
    edge = .156+.005*np.sin(2*turn+1)+.0025*np.sin(5*turn)
    brim = -melt(.0035, -(np.abs(y-level)-.0023), -(r-edge))
    top = [x-.09*np.maximum(y-.04, 0), y+.05*np.maximum(y-.05, 0)*np.sin(turn+.6), z*.92+.10*np.maximum(y
        -.04, 0)]
    lump = .0032*noise(p, .1, 21)+.0014*noise(p, .045, 22)
    crown = ellipsoid(top, (0, -.012, 0), (.1005, .118, .1135))+lump
    shell = largest([crown, -(crown+.005), -y-.0015])
    return melt(.014, np.maximum(brim, -(crown+.004)), shell)


def hatband(p):
    x, y, z = hat_frame(p)
    turn = np.arctan2(x, z)
    r = length(x/.101, z*.92/.1135)*.105
    cord = lambda o:length(r-.1072, y-.0135-.0022*np.sin(46*turn+o))-.0024
    return np.minimum(cord(0), cord(np.pi))


STIFF = {"belt":(belt, (-.24, .97, -.22), (.24, 1.1, .24), .0017, "strap"), "buckle":(buckle, (-.04, .99,
    .08), (.04, 1.07, .22), .0010, "iron"), "purse":(purse, (.09, .87, .08), (.23, 1.06, .22), .0014,
    "strap"), "sheath":(sheath, (.17, .76, -.09), (.29, 1.03, .02), .0015, "thong"), "knife":(knife, (.18,
    .98, -.05), (.25, 1.12, .02), .0013, "wood"), "shoes":(shoe, (-.27, -.005, -.12), (.27, .14, .25),
    .0018, "shoe"), "cuffs":(cuffs, (-.57, 1.0, .1), (.57, 1.17, .27), .0011, "linen"), "hat":(hat, (-.21,
    1.58, -.15), (.21, 1.83, .28), .0016, "felt"), "hatband":(hatband, (-.13, 1.63, -.1), (.13, 1.75, .21),
    .0011, "thong")}


def stiff(name):
    f, lo, hi, v, mat = STIFF[name]
    o = mesh_of(name, f, lo, hi, v)
    return o, mat
