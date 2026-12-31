"""Sculpting with distances, for shapes that flow into each other: a body, a sleeve, a face.

A shape is a function that says how far a point is from its surface, negative
inside. Shapes are melted together (`melt`), cut (`carve`) and wrinkled by
adding to the distance, and the surface at zero is turned into a mesh.

Points are the game's: x to the right, y up, z the way the body faces, all in
metres. `mesh_of` turns them into Blender's.
"""
import bpy
import numpy as np
import openvdb


def length(*parts):
    return np.sqrt(sum(part * part for part in parts))


def ellipsoid(p, centre, radii):
    q = [(p[i] - centre[i]) / radii[i] for i in range(3)]
    near = length(*q)
    slope = length(*[q[i] / radii[i] for i in range(3)])
    return near * (near - 1) / np.maximum(slope, 1e-6)


def limb(p, start, end, r0, r1, flat=1.0, bend=None):
    """A rounded cone between two points. `flat` under 1 narrows it from front to back."""
    a, b = np.array(start, float), np.array(end, float)
    along = b - a
    t = sum((p[i] - a[i]) * along[i] for i in range(3)) / float(along @ along)
    t = np.clip(t, 0, 1)
    middle = [a[i] + t * along[i] for i in range(3)]
    if bend is not None:
        bow = 4 * t * (1 - t)
        middle = [middle[i] + bow * bend[i] for i in range(3)]
    away = length(p[0] - middle[0], p[1] - middle[1], (p[2] - middle[2]) / flat)
    return (away - (r0 + (r1 - r0) * t)) * min(1.0, flat)


def loft(p, sections):
    """An upright body from cuts across it: (y, half width, half depth, z of its middle), lowest first."""
    table = np.array(sections, float)
    y = np.clip(p[1], table[0, 0], table[-1, 0])
    wide, deep, middle = (smooth_table(y, table[:, 0], table[:, i]) for i in (1, 2, 3))
    qx, qz = p[0] / wide, (p[2] - middle) / deep
    near = length(qx, qz)
    slope = length(qx / wide, qz / deep)
    side = near * (near - 1) / np.maximum(slope, 1e-6)
    ends = np.maximum(table[0, 0] - p[1], p[1] - table[-1, 0])
    return np.maximum(side, ends)


def smooth_table(at, xs, ys):
    """Values between those given, eased so that no cut shows as a crease."""
    index = np.clip(np.searchsorted(xs, at) - 1, 0, len(xs) - 2)
    slopes = np.gradient(ys, xs)
    x0, x1 = xs[index], xs[index + 1]
    t = (at - x0) / (x1 - x0)
    h = x1 - x0
    t2, t3 = t * t, t * t * t
    return (
        (2 * t3 - 3 * t2 + 1) * ys[index]
        + (t3 - 2 * t2 + t) * h * slopes[index]
        + (-2 * t3 + 3 * t2) * ys[index + 1]
        + (t3 - t2) * h * slopes[index + 1]
    )


def melt(k, *shapes):
    """Joined, with the crease between them filled over about `k` metres."""
    whole = shapes[0]
    for shape in shapes[1:]:
        h = np.maximum(k - np.abs(whole - shape), 0) / k
        whole = np.minimum(whole, shape) - h * h * k * 0.25
    return whole


def carve(shape, tool, k=0.004):
    return -melt(k, -shape, tool)


def mesh_of(name, shape, low, high, voxel):
    """The surface of `shape` inside a box, as a Blender object of small quads."""
    axes = [np.arange(low[i], high[i] + voxel, voxel, dtype=np.float32) for i in range(3)]
    p = [axes[0][:, None, None], axes[1][None, :, None], axes[2][None, None, :]]
    field = np.broadcast_to(shape(p), [len(axis) for axis in axes])
    band = 3 * voxel
    grid = openvdb.FloatGrid(band)
    grid.copyFromArray(np.clip(field, -band, band).astype(np.float32))
    points, quads = grid.convertToQuads(0.0)
    if len(points) == 0:
        raise SystemExit(f"{name} has no surface")
    points = points * voxel + np.array(low)
    # The game's (x, y, z) is Blender's (x, z, y): the swap also turns the faces the right way out.
    points = points[:, [0, 2, 1]]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points.tolist(), [], quads.tolist())
    mesh.update()
    item = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(item)
    if volume_of(mesh) < 0:
        mesh.flip_normals()
    mesh.shade_smooth()
    return item


def volume_of(mesh):
    mesh.calc_loop_triangles()
    corners = np.empty(len(mesh.vertices) * 3, np.float64)
    mesh.vertices.foreach_get("co", corners)
    corners = corners.reshape(-1, 3)
    faces = np.empty(len(mesh.loop_triangles) * 3, np.int32)
    mesh.loop_triangles.foreach_get("vertices", faces)
    a, b, c = (corners[faces.reshape(-1, 3)[:, i]] for i in range(3))
    return float(np.einsum("ij,ij->i", a, np.cross(b, c)).sum() / 6)
