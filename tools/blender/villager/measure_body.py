# The man, turned to face +Y (the game's +z), his shape fixed, only the body kept.
import bpy, math, mathutils, numpy as np
bpy.ops.preferences.addon_enable(module="bl_ext.blender_org.mpfb")
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
bpy.ops.wm.open_mainfile(filepath="man.blend")
h = bpy.data.objects["Human"]
rig = bpy.data.objects["Human.rig"]
TargetService.bake_targets(h)
print("keys", h.data.shape_keys)
turn = mathutils.Matrix.Rotation(math.pi, 4, "Z")
for o in (h, rig):
    o.data.transform(turn)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath="base.blend")
dg = bpy.context.evaluated_depsgraph_get()
m = h.evaluated_get(dg).to_mesh()
m.calc_loop_triangles()
co = np.empty(len(m.vertices)*3, np.float32)
m.vertices.foreach_get("co", co)
tri = np.empty(len(m.loop_triangles)*3, np.int32)
m.loop_triangles.foreach_get("vertices", tri)
co = co.reshape(-1, 3)
print("low/high", co.min(0), co.max(0), len(co))
import openvdb
V = .004
pts = co[:, [0, 2, 1]]
xf = openvdb.createLinearTransform(voxelSize=V)
# the swap of two axes turns the faces inside out, so their corners go the other way
g = openvdb.FloatGrid.createLevelSetFromPolygons(pts.astype(np.float64), triangles=tri.reshape(-1, 3)[:,
    ::-1].astype(np.uint32), transform=xf, halfWidth=20)
lo = np.floor(pts.min(0)/V).astype(int)-22
hi = np.ceil(pts.max(0)/V).astype(int)+22
a = np.full(hi-lo, 20*V, np.float32)
g.copyToArray(a, ijk=tuple(int(v) for v in lo))
print("sdf", a.shape, a.min(), a.max())
np.savez("body_sdf.npz", sdf=a, low=lo*V, voxel=V)
