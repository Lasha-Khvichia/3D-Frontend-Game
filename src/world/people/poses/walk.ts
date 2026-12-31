import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Figure } from "../body/Figure";
import { hang, outward, SIDES } from "./arms";
import { touchDown } from "./feet";
import { round } from "./keyed";

const DEGREES = Math.PI / 180;

/**
 * How a walking leg moves, from one heel coming down to the same heel coming down
 * again, every tenth of the way, in degrees. Measured on people walking at their
 * own pace (Winter, Perry): the thigh forward of upright, the knee's bend, and the
 * shoe's toe above its heel. The other leg is half a round behind.
 */
const THIGH = [27, 23, 16, 7, -3, -12, -10, 6, 22, 29];
const KNEE = [4, 15, 16, 11, 7, 12, 38, 61, 48, 17];
const TOE_UP = [18, 1, 0, 0, -2, -17, -52, -42, -8, 12];

/** Metres a second the measured walk goes at. Slower, every angle is smaller. */
const MEASURED_PACE = 1.35;
/** The least a leg swings, however slowly he goes. */
const SHUFFLE = 0.45;

const thigh = new Vector3();
const shin = new Vector3();
const HINGE = new Vector3(1, 0, 0);
const facing = new Quaternion();

/** How much of the measured walk's swing a pace has. */
export function swingAt(pace: number): number {
  return Math.min(1.12, Math.max(SHUFFLE, pace / MEASURED_PACE));
}

/** One moment of walking. `phase` counts whole rounds of both legs. */
export function walk(figure: Figure, phase: number, swing: number): void {
  const turn = phase * Math.PI * 2;
  figure.reset();
  // The hips turn with the forward leg and dip on the side that swings; the shoulders go the other way.
  const hips = Math.cos(turn) * 0.075 * swing;
  const dip = Math.sin(turn) * 0.045 * swing;
  figure.bend("pelvis", 0.03, -hips, -dip);
  figure.bend("spine_01", 0.02, hips * 0.8, dip * 0.8);
  figure.bend("spine_03", 0.03, hips * 1.1, dip * 0.3);
  figure.bend("neck_01", -0.02, -hips * 0.6, 0);
  figure.bend("head", -0.04 + Math.sin(turn * 2) * 0.008, -hips * 0.35, 0);
  for (const side of SIDES) {
    const own = side === "r" ? phase : phase + 0.5;
    const lift = round(THIGH, own) * DEGREES * swing;
    const bent = round(KNEE, own) * DEGREES * (0.35 + 0.65 * swing);
    const x = outward(side);
    thigh.set(x * 0.02, -Math.cos(lift), Math.sin(lift)).normalize();
    shin.set(x * -0.03, -Math.cos(lift - bent), Math.sin(lift - bent)).normalize();
    figure.point("leg", side, thigh, shin, HINGE);
    // Each arm swings with the other leg, its elbow closing as it comes forward.
    const ahead = -Math.cos(own * Math.PI * 2);
    hang(figure, side, (ahead * 17 + 1) * DEGREES * swing, (19 + ahead * 9) * DEGREES, 0.15);
    figure.close(side, 0.28);
  }
  figure.settle();
  for (const side of SIDES) {
    const own = side === "r" ? phase : phase + 0.5;
    const pitch = round(TOE_UP, own) * DEGREES * swing;
    figure.face(
      "leg",
      side,
      Quaternion.RotationYawPitchRollToRef(outward(side) * 0.1, -pitch, 0, facing),
    );
    // While he pushes off, the toes stay flat on the ground and the shoe bends over them.
    const done = own - Math.floor(own);
    const pushing = done > 0.38 && done < 0.72 ? 1 - Math.max(0, (done - 0.62) / 0.1) : 0;
    figure.bend(side === "r" ? "ball_r" : "ball_l", Math.min(0, pitch) * pushing * 0.85);
  }
  touchDown(figure);
}

/**
 * Metres he covers in one round of both legs at the full swing: worked out from
 * how far the standing foot goes back under him, so that no shoe slides.
 */
export const STRIDE = (() => {
  const figure = new Figure();
  const heel = new Vector3(0.189, 0, -0.045);
  const at = (phase: number): number => {
    walk(figure, phase, 1);
    figure.settle();
    return figure.follow("foot_r", heel, new Vector3()).z;
  };
  return (at(0.1) - at(0.38)) / 0.28;
})();
