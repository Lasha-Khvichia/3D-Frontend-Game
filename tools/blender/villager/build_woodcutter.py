"""Builds the woodcutter from nothing, one step after another. Plain Python, not Blender's.

python tools/blender/villager/build_woodcutter.py <work folder> [--blender <exe>] [--from <step>]

The work folder must hold `assets/` and `blender-home/` (see README.md). Every step
leaves its result there, so a build can go on from any step.
"""
import argparse, os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
GARMENTS = ("shirt", "drawers", "breeches", "hose", "doublet", "jerkin")
STEPS = [("make_body",), ("measure_body",), ("add_face",), ("groom_beard",)]
STEPS += [("sew_clothes", garment) for garment in GARMENTS]
# The collar lies on the jerkin, and the belt and buttons are cut to it as it hangs.
STEPS += [("sew_clothes", "collar"), ("trim_jerkin",), ("dress_body",), ("make_low",)]
STEPS += [("bake_sheet", kind) for kind in ("colour", "shade", "relief")]
STEPS += [("write_pictures",), ("pack_villager",)]


def run(step, blender, work):
    script, *rest = step
    environment = dict(os.environ, BLENDER_USER_RESOURCES=os.path.join(work, "blender-home"),
        PYTHONPATH=os.pathsep.join((HERE, os.path.dirname(HERE))), PYTHONDONTWRITEBYTECODE="1")
    command = [blender, "--background", "--python-use-system-env", "--python-exit-code", "1",
        "--python", os.path.join(HERE, script+".py"), "--", *rest]
    log = os.path.join(work, "-".join(step)+".log")
    with open(log, "w", encoding="utf8") as out:
        return subprocess.run(command, cwd=work, env=environment, stdout=out, stderr=out).returncode, log


def main():
    options = argparse.ArgumentParser()
    options.add_argument("work")
    options.add_argument("--blender", default="D:/Blender/blender.exe")
    options.add_argument("--from", dest="first", default=STEPS[0][0])
    chosen = options.parse_args()
    names = [" ".join(step) for step in STEPS]
    start = next(i for i, name in enumerate(names) if name.startswith(chosen.first))
    for name, step in list(zip(names, STEPS))[start:]:
        began = time.time()
        failed, log = run(step, chosen.blender, os.path.abspath(chosen.work))
        print(f"{name}: {'FAILED, see '+log if failed else 'done'}, {time.time()-began:.0f} s", flush=True)
        if failed:
            sys.exit(1)


main()
