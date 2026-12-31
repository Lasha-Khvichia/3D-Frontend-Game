import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Figure } from "../body/Figure";
import { handFacing, outward, SIDES } from "./arms";
import { PELVIS_HEIGHT, SEAT } from "./rest";

const target = new Vector3();
const pole = new Vector3();
const fingers = new Vector3();
const palm = new Vector3();
const facing = new Quaternion();

/** Astride a broom `seat` metres over the ground between his feet: bent low over it, both hands on it, his legs trailing. */
export function ride(figure: Figure, seconds: number, seat: number): void {
  figure.reset();
  const sway = Math.sin(seconds * 1.7) * 0.015;
  figure.shift.y = seat + SEAT - PELVIS_HEIGHT;
  figure.bend("pelvis", 0.42);
  figure.bend("spine_01", 0.16, 0, sway);
  figure.bend("spine_02", 0.12);
  figure.bend("spine_03", 0.1, 0, sway);
  figure.bend("neck_01", -0.32);
  figure.bend("head", -0.38);
  figure.settle();
  for (const side of SIDES) {
    const x = outward(side);
    target.set(x * 0.17, seat - 0.62, -0.42 + sway * x);
    figure.reach("leg", side, target, pole.set(x * 0.25, -0.2, 1));
    figure.settle();
    figure.face("leg", side, Quaternion.RotationYawPitchRollToRef(x * 0.1, 0.9, 0, facing));
    target.set(x * 0.035, seat + 0.07, side === "r" ? 0.6 : 0.48);
    figure.reach("arm", side, target, pole.set(x, -0.5, -0.2));
    figure.settle();
    fingers.set(-x * 0.55, -0.5, 0.7).normalize();
    figure.face(
      "arm",
      side,
      handFacing(side, fingers, palm.set(-x * 0.5, -1, 0).normalize(), facing),
    );
    figure.close(side, 0.85);
  }
}
