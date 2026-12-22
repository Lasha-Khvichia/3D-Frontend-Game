import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { lookAtGround } from "../player/aim/lookAtGround";
import type { World } from "./buildWorld";

/** Metres the shovel reaches. */
const REACH = 1.6;
/** Snow lower than this is not worth a cut. */
const WORTH_DIGGING = 0.03;
/** Metres a second a full blade is thrown at, and how far above the look it leaves. */
const THROWN = 5.2;
const LOFTED = 1.7;
/** Share of normal speed left while digging or throwing, and with a full blade held out in front. */
const WHILE_WORKING = 0.45;
const WHILE_LOADED = 0.72;

const FORWARD = Vector3.Forward();
const aimed = new Vector3();
const from = new Vector3();
const speed = new Vector3();

/**
 * One step of the shovel's work on the snow: what a cut takes, where the load
 * goes, and how much it slows the player. Returns the line to show them.
 */
export function shovelSnow(world: World): string {
  const { carrying, player, snow, sound } = world;
  const { shovel, holdingShovel } = carrying;
  const { controller } = player;
  const facing = controller.camera.getDirection(FORWARD);
  const eye = controller.camera.position;
  const working = shovel.phase === "dig" || shovel.phase === "throw";
  controller.setBurden(working ? WHILE_WORKING : shovel.load > 0 ? WHILE_LOADED : 1);

  if (carrying.shovelMoment === "drop") {
    const { x, z } = controller.bean.position;
    snow.heap(x + facing.x * 0.6, z + facing.z * 0.6, shovel.empty());
  }
  if (carrying.shovelMoment === "release" && shovel.load > 0) {
    from.copyFrom(eye).addInPlace(facing).addInPlaceFromFloats(0, -0.25, 0);
    speed.copyFrom(facing).scaleInPlace(THROWN).addInPlaceFromFloats(0, LOFTED, 0);
    snow.thrown.throw(from, speed, shovel.empty());
    sound.deed("toss");
  }
  if (!holdingShovel) return "";
  if (shovel.load > 0) return "Click  throw the snow";
  const aim = lookAtGround(eye, facing, snow, REACH, aimed);
  if (!aim) return "";
  if (carrying.shovelMoment === "bite") {
    shovel.load = snow.dig(aim.x, aim.z, Math.atan2(facing.x, facing.z));
    if (shovel.load > 0) sound.deed("scoop");
  }
  return snow.standsAt(aim.x, aim.z) > WORTH_DIGGING ? "Click  dig the snow" : "";
}
