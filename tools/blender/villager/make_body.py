import bpy, sys, math, mathutils, time
bpy.ops.preferences.addon_enable(module="bl_ext.blender_org.mpfb")
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
info = TargetService.get_default_macro_info_dict()
info.update(gender=1.0, age=.66, muscle=.66, weight=.5, proportions=.6, height=.52, race=dict(asian=0,
    caucasian=1, african=0))
h = HumanService.create_human(macro_detail_dict=info, feet_on_ground=True, scale=0.1)
both = lambda n, w:[("l-"+n, w), ("r-"+n, w)]
T = [("head-rectangular", .35), ("head-age-incr", .35), ("head-fat-decr", .25), ("nose-scale-vert-incr",
    .15), ("nose-hump-incr", .35), ("nose-width2-incr", .25), ("nose-point-width-incr", .2),
    ("chin-prominent-incr", .25), ("chin-width-incr", .3), ("forehead-trans-backward", .15),
    ("mouth-scale-horiz-incr", .15), ("mouth-angles-down", .1), ("mouth-laugh-lines-in",
    .5)]+both("cheek-bones-incr", .35)+both("cheek-inner-decr", .3)+both("eye-scale-decr",
    .12)+both("eye-bag-incr", .35)+both("eye-push2-in", .2)+both("ear-scale-incr",
    .15)+[("r-eye-trans-down", .06), ("nose-trans-in", .05)]
for n, w in T:
    p = TargetService.target_full_path(n)
    if p:
        TargetService.load_target(h, p, weight=w, name=n)
    else:
        print("NO TARGET", n)
rig = HumanService.add_builtin_rig(h, "game_engine")
print("RIG", rig.name, len(rig.data.bones), "height", h.dimensions.z)
bpy.ops.wm.save_as_mainfile(filepath="man.blend")
import photograph
photograph.look(["front", "face", "face2"], "clay")
