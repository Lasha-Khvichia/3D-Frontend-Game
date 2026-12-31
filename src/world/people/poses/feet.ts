import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Figure, Side } from "../body/Figure";

/** Metres of an ankle over the ground, with the shoe flat on it. */
export const ANKLE = 0.071;
/** Under the heel, the ball and the toes of the right shoe, in the first stance. */
const SOLE = [
  ["foot_r", new Vector3(0.189, 0, -0.045)],
  ["foot_r", new Vector3(0.193, 0, 0.13)],
  ["ball_r", new Vector3(0.193, 0, 0.225)],
] as const;
const LEFT = { foot_r: "foot_l", ball_r: "ball_l" } as const;

const under = new Vector3();
const facing = new Quaternion();
const forward = new Vector3(0, 0, 1);

/** Sets the ankles down where they should stand, the knees over the toes. Needs `settle`. */
export function standOn(figure: Figure, side: Side, ankle: Vector3, turned: number): void {
  figure.reach("leg", side, ankle, forward);
  figure.settle();
  figure.face("leg", side, Quaternion.RotationYawPitchRollToRef(turned, 0, 0, facing));
}

/** Lifts or lowers the whole body until the lowest part of a shoe just touches the ground. */
export function touchDown(figure: Figure): void {
  figure.settle();
  let lowest = Infinity;
  for (const [joint, right] of SOLE) {
    lowest = Math.min(lowest, figure.follow(joint, right, under).y);
    mirrored.set(-right.x, right.y, right.z);
    lowest = Math.min(lowest, figure.follow(LEFT[joint], mirrored, under).y);
  }
  figure.shift.y -= lowest;
}

const mirrored = new Vector3();
