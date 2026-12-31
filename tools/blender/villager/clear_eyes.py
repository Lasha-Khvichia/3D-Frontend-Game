"""The outer, see-through skin of MakeHuman's eye is empty in its picture: taken off, the painted eye is left."""
import bpy, bmesh, numpy as np, os


def without_cornea(mesh):
    im = bpy.data.images.load(os.path.abspath("assets/eyes/materials/brownlight_eye.png"))
    w, h = im.size
    a = np.empty(w*h*4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)[:,:, 3]
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv = bm.loops.layers.uv.active
    gone = []
    for f in bm.faces:
        u = sum((l[uv].uv.x for l in f.loops))/len(f.loops)
        v = sum((l[uv].uv.y for l in f.loops))/len(f.loops)
        if a[min(h-1, max(0, int(v*h))), min(w-1, max(0, int(u*w)))] < .5:
            gone.append(f)
    n = len(bm.faces)
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bmesh.ops.delete(bm, geom=[x for x in bm.verts if not x.link_faces], context="VERTS")
    bm.to_mesh(mesh)
    bm.free()
    print("eye faces", n, "empty", len(gone))
