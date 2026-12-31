import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Figure } from "../body/Figure";
import { handFacing, hang, outward, SIDES } from "./arms";
import { ANKLE, standOn } from "./feet";

const target = new Vector3();
const pole = new Vector3();
const fingers = new Vector3();
const palm = new Vector3();
const facing = new Quaternion();

/** Breathing: about fourteen breaths a minute. */
const breath = (seconds: number): number => Math.sin(seconds * 1.45);

/** On his feet, at his ease: his weight goes slowly from one leg to the other. */
export function stand(figure: Figure, seconds: number): void {
  figure.reset();
  const over = Math.sin(seconds * 0.23) * 0.6 + Math.sin(seconds * 0.091 + 1) * 0.4;
  const air = breath(seconds) * 0.012;
  figure.shift.set(over * 0.022, -0.012, 0);
  figure.bend("pelvis", 0, 0, over * 0.03);
  figure.bend("spine_01", 0.01, 0, -over * 0.035);
  figure.bend("spine_03", 0.03 - air, Math.sin(seconds * 0.17) * 0.03, 0);
  figure.bend("neck_01", 0.01 + air * 0.7, 0, 0);
  figure.bend("head", -0.02 + air * 0.4, 0, 0);
  for (const side of SIDES) {
    hang(figure, side, -0.02 + air, 0.3 + over * outward(side) * 0.03, 0.15);
    figure.close(side, 0.3);
  }
  figure.settle();
  for (const side of SIDES) {
    target.set(outward(side) * 0.115, ANKLE, side === "r" ? -0.02 : 0.035);
    standOn(figure, side, target, outward(side) * 0.16);
  }
}

/** Standing at a fire with both hands held out to it, now and then rubbing them. */
export function warmHands(figure: Figure, seconds: number): void {
  stand(figure, seconds);
  figure.bend("spine_01", 0.07);
  figure.bend("spine_03", 0.08 - breath(seconds) * 0.012);
  figure.bend("head", 0.16);
  figure.settle();
  const rubbing = Math.max(0, Math.sin(seconds * 0.42) - 0.55) / 0.45;
  for (const side of SIDES) {
    const x = outward(side);
    const slide = Math.sin(seconds * 9) * 0.02 * rubbing * x;
    target.set(
      x * (0.15 - 0.1 * rubbing),
      1.03 + 0.012 * Math.sin(seconds * 0.7 + x),
      0.36 + slide,
    );
    figure.reach("arm", side, target, pole.set(x * 0.7, -0.7, -0.5));
    figure.settle();
    fingers.set(-x * (0.12 + 0.35 * rubbing), 0.18, 1).normalize();
    palm.set(-x * rubbing, -1 + rubbing, 0.35).normalize();
    figure.face("arm", side, handFacing(side, fingers, palm, facing));
    figure.close(side, 0.1);
  }
}

/** The pelvis over the top of whatever he sits on. */
export const SEAT = 0.1;
export const PELVIS_HEIGHT = 0.942;

/** Sitting, his hands on his knees, leaning a little forward. */
export function sit(figure: Figure, seconds: number, seatHeight: number): void {
  figure.reset();
  const air = breath(seconds) * 0.014;
  figure.shift.y = seatHeight + SEAT - PELVIS_HEIGHT;
  figure.bend("pelvis", -0.12);
  figure.bend("spine_01", 0.16);
  figure.bend("spine_02", 0.1);
  figure.bend("spine_03", 0.1 - air, Math.sin(seconds * 0.13) * 0.05);
  figure.bend("neck_01", -0.06 + air);
  figure.bend("head", -0.1, 0, Math.sin(seconds * 0.19) * 0.03);
  figure.settle();
  for (const side of SIDES) {
    const x = outward(side);
    target.set(x * 0.15, ANKLE, side === "r" ? 0.4 : 0.45);
    figure.reach("leg", side, target, pole.set(x * 0.12, 0.5, 1));
    figure.settle();
    figure.face("leg", side, Quaternion.RotationYawPitchRollToRef(x * 0.2, 0, 0, facing));
    const knee = side === "r" ? "calf_r" : "calf_l";
    figure.follow(knee, KNEE_TOP[side], target);
    target.y += 0.045;
    target.z -= 0.13;
    figure.reach("arm", side, target, pole.set(x, -0.3, -0.6));
    figure.settle();
    fingers.set(-x * 0.25, -0.32, 1).normalize();
    figure.face("arm", side, handFacing(side, fingers, palm.set(0, -1, -0.3).normalize(), facing));
    figure.close(side, 0.22);
  }
}

const KNEE_TOP = {
  r: new Vector3(0.151, 0.515, 0.085),
  l: new Vector3(-0.151, 0.515, 0.085),
};

/** Metres his back is under his pelvis when he lies on it. */
const BACK = 0.115;

/** On his back in bed, his hands on his chest: the pelvis over the place he stands at, the head behind it. */
export function sleep(figure: Figure, seconds: number, bedTop: number): void {
  figure.reset();
  const air = Math.sin(seconds * 1.05) * 0.02;
  figure.shift.y = bedTop + BACK - PELVIS_HEIGHT;
  figure.bend("pelvis", -Math.PI / 2);
  figure.bend("spine_01", 0.03);
  figure.bend("spine_03", 0.05 - air);
  // The pillow.
  figure.bend("neck_01", 0.16 + air * 0.6);
  figure.bend("head", 0.1, 0.12);
  figure.settle();
  for (const side of SIDES) {
    const x = outward(side);
    target.set(x * 0.13, bedTop + 0.075, 0.86);
    figure.reach("leg", side, target, pole.set(x * 0.3, 1, 0));
    figure.settle();
    const [toes, tip] = [-1.05, x * 0.35];
    figure.face("leg", side, Quaternion.RotationYawPitchRollToRef(tip, toes, 0, facing));
    target.set(x * 0.07, bedTop + 0.26 + air * 1.5, -0.2 + (side === "r" ? 0 : 0.06));
    figure.reach("arm", side, target, pole.set(x, -0.6, 0.2));
    figure.settle();
    fingers.set(-x, 0, 0.15).normalize();
    figure.face("arm", side, handFacing(side, fingers, palm.set(0, -1, 0), facing));
    figure.close(side, 0.25);
  }
}
