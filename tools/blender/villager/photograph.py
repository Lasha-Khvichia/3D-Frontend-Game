import bpy, math, mathutils, os


def look(views, tag, samples=32):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.view_settings.view_transform = "AgX"
    w = s.world or bpy.data.worlds.new("w")
    s.world = w
    b = w.node_tree.nodes.get("Background")
    b.inputs[0].default_value = (.55, .66, .85, 1)
    b.inputs[1].default_value = .8
    if "sun" not in bpy.data.objects:
        for name, d, e, a in (("sun", (-.6, .8, -.8), 3.4, .06), ("rim", (.8, -.5, -.3), 1.0, .3)):
            l = bpy.data.objects.new(name, bpy.data.lights.new(name, "SUN"))
            l.data.energy = e
            l.data.angle = a
            l.rotation_euler = mathutils.Vector(d).to_track_quat("-Z", "Y").to_euler()
            s.collection.objects.link(l)
        s.collection.objects.link(bpy.data.objects.new("cam", bpy.data.cameras.new("cam")))
    cam = bpy.data.objects["cam"]
    s.camera = cam
    top = max((o.matrix_world@mathutils.Vector(c)).z for o in s.objects if o.type == "MESH"
        for c in o.bound_box)
    eye = 1.63
    V = {"front":((0, -4.2, 1.05), (0, 0, .92), 60, (520, 900)), "side":((-4, -1, 1.1), (0, 0, .92), 60,
        (520, 900)), "back":((1.8, 3.8, 1.4), (0, 0, .92), 60, (520, 900)), "face":((.12, -.95, 1.66), (0,
        -.02, 1.6), 75, (700, 800)), "face2":((-.75, -.6, 1.66), (0, -.02, 1.6), 75, (700, 800)),
        "half":((.7, -1.9, 1.5), (0, 0, 1.3), 62, (800, 800)), "chest":((.28, -1.05, 1.42), (0, 0, 1.3), 62,
        (1000, 1100)), "legs":((-.7, -1.7, .75), (0, 0, .5), 62, (800, 1100)), "card":((-.75, -2.35, 1.45),
        (0, 0, 1.17), 62, (900, 1200)), "near":((-.42, -.88, 1.62), (0, -.05, 1.6), 68, (1000, 1100)),
        "whole":((-1.0, -3.9, 1.25), (0, 0, .9), 62, (700, 1100)), "rear":((1.6, 3.6, 1.45), (0, 0, .9), 62,
        (700, 1100))}
    s.render.image_settings.file_format = "JPEG"
    s.render.image_settings.quality = 92
    for v in views:
        at, to, lens, (wd, ht) = V[v]
        cam.location = at
        cam.data.lens = lens
        cam.rotation_euler = (mathutils.Vector(to)-mathutils.Vector(at)).to_track_quat("-Z", "Y").to_euler()
        s.render.resolution_x = wd
        s.render.resolution_y = ht
        s.render.filepath = os.path.abspath(f"{tag}-{v}.jpg")
        bpy.ops.render.render(write_still=True)
