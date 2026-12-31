import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { HANDS, type Figure, type Side } from "../body/Figure";

export const SIDES: readonly Side[] = ["l", "r"];
/** Which way is outward: his right is +x. */
export const outward = (side: Side): number => (side === "r" ? 1 : -1);

const upper = new Vector3();
const lower = new Vector3();
const axis = new Vector3();
const want = new Quaternion();
const rest = new Quaternion();
const third = new Vector3();

/** An arm hanging from the shoulder, swung forward and bent at the elbow, in radians. */
export function hang(figure: Figure, side: Side, swing: number, bent: number, wide = 0.14): void {
  const x = outward(side);
  upper.set(x * wide, -Math.cos(swing), Math.sin(swing)).normalize();
  lower.set(x * wide * 0.2, -Math.cos(swing + bent), Math.sin(swing + bent)).normalize();
  Vector3.CrossToRef(upper, lower, axis);
  figure.point("arm", side, upper, lower, axis.normalize());
}

/** How a hand is turned so that its fingers lie along one direction and its palm looks another way. */
export function handFacing(
  side: Side,
  fingers: Vector3,
  palm: Vector3,
  out: Quaternion,
): Quaternion {
  const own = HANDS[side];
  frame(own.fingers, own.palm, rest);
  frame(fingers, palm, want);
  return want.multiplyToRef(Quaternion.InverseToRef(rest, rest), out);
}

/** The turn that lays x along the fingers and y as near the palm's look as it can be. */
function frame(fingers: Vector3, palm: Vector3, into: Quaternion): void {
  axis.copyFrom(fingers).scaleInPlace(-Vector3.Dot(palm, fingers)).addInPlace(palm).normalize();
  Vector3.CrossToRef(fingers, axis, third);
  Quaternion.RotationQuaternionFromAxisToRef(fingers, axis, third, into);
}
