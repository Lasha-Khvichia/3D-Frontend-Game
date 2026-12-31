import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { HANDS, type Figure, type Side } from "../body/Figure";
import { jointIndex } from "../body/joints";
import { handFacing, outward, SIDES } from "./arms";
import { ANKLE, standOn } from "./feet";
import { keyed, keyedPlace, type Key } from "./keyed";

/** Metres from his feet to the middle of the block, and how high the block and a log on it are. */
export const BLOCK_AHEAD = 0.88;
export const BLOCK_HIGH = 0.42;
export const LOG_HIGH = 0.34;
const LOG_THICK = 0.085;
/** Metres from the butt of the axe's handle to the middle of its blade. */
export const AXE_LONG = 0.76;
/** Where the logs wait for him: a low stack by his left foot, as he sees it, and its top. */
export const STACK = { right: -0.45, ahead: 0.31, top: 0.41 } as const;

/** Seconds one log takes, from bending for it to straightening up after the blow. */
export const LOG_TAKES = 5.4;
/** The moments in it: he has the log, it stands on the block, the axe meets it, the axe is in the block. */
export const LOG_TAKEN = 0.62;
export const LOG_SET = 1.42;
export const BLOW = 2.78;
const LANDS = 2.84;

/** Where the axe is and where the log is at a moment, from the ground between his feet. */
export type Chopping = {
  readonly butt: Vector3;
  /** From the butt to the head, one metre long. */
  readonly along: Vector3;
  /** The way the blade's edge looks. */
  readonly edge: Vector3;
  /** The middle of the log he is to split. */
  readonly log: Vector3;
};

type Place = readonly [at: number, x: number, y: number, z: number, sharp?: "sharp"];
type Amount = readonly [at: number, is: number, sharp?: "sharp"];
const places = (...keys: Place[]): Key<Vector3>[] =>
  keys.map(([at, x, y, z, sharp]) => ({ at, is: new Vector3(x, y, z), sharp: sharp === "sharp" }));
const amounts = (...keys: Amount[]): Key<number>[] =>
  keys.map(([at, is, sharp]) => ({ at, is, sharp: sharp === "sharp" }));

/**
 * The butt of the axe's handle, and which way the handle points from there. He carries it level
 * at his right side, its head before him, till the log is set; goes up over his head; comes down through the log
 * into the block; is worked loose; and goes back to his side.
 */
const BUTT = places(
  [0, 0.3, 0.84, -0.5],
  [LOG_TAKEN, 0.32, 0.7, -0.36],
  [1.5, 0.3, 0.8, -0.32],
  [2.02, 0.03, 0.9, 0.22],
  [2.5, 0, 1.72, 0.06],
  [2.62, 0, 1.5, 0.37, "sharp"],
  [LANDS, 0, 0.68, 0.16],
  [3.2, 0, 0.68, 0.16],
  [3.36, 0, 0.8, 0.14],
  [3.48, 0, 0.72, 0.12],
  [3.9, 0.14, 0.84, -0.2],
  [4.5, 0.3, 0.84, -0.5],
  [LOG_TAKES, 0.3, 0.84, -0.5],
);
const ALONG = places(
  [0, 0.03, -0.06, 1],
  [LOG_TAKEN, 0.02, -0.14, 1],
  [1.5, 0.04, 0.02, 1],
  [2.02, 0.36, 0.5, 0.78],
  [2.5, 0.05, 0.42, -0.9],
  [2.62, 0, 0.8, 0.6, "sharp"],
  [LANDS, 0, -0.32, 0.95],
  [3.2, 0, -0.32, 0.95],
  [3.36, 0, -0.44, 0.9],
  [3.48, 0, -0.26, 0.96],
  [3.9, 0.12, 0.1, 0.98],
  [4.5, 0.03, -0.06, 1],
  [LOG_TAKES, 0.03, -0.06, 1],
);
/** The way the blade looks: down as he carries it, up over his head, and down into the wood. */
const EDGE = places(
  [0, 0, -1, 0],
  [1.5, 0, -1, 0.05],
  [2.02, 0.1, -0.8, 0.55],
  [2.26, 0, 0.1, 1],
  [2.5, 0, 1, 0.45],
  [2.62, 0, -0.6, 0.8, "sharp"],
  [LANDS, 0, -1, -0.3],
  [3.48, 0, -1, -0.3],
  [4.5, 0, -1, 0],
  [LOG_TAKES, 0, -1, 0],
);
/** How far up the handle the right hand is: under the head to carry it, down by the left to strike. */
const RIGHT_HOLDS = amounts(
  [0, 0.56],
  [2.02, 0.42],
  [2.5, 0.22],
  [3.2, 0.22],
  [3.5, 0.24],
  [3.9, 0.44],
  [4.5, 0.56],
  [LOG_TAKES, 0.56],
);
const LEFT_HOLDS = 0.07;
/** How much of the left hand is on the axe. */
const GRIPS = amounts([0, 0], [1.56, 0], [1.98, 1], [3.55, 1], [3.95, 0], [LOG_TAKES, 0]);

/** The left palm while it is not on the axe: at his side, on the log, with it to the block, and away. */
const FREE = places(
  [0, -0.34, 0.8, 0.12],
  [LOG_TAKEN, STACK.right - LOG_THICK, STACK.top + LOG_THICK + 0.06, STACK.ahead],
  [1.05, -0.3, 0.86, 0.6],
  [1.34, -LOG_THICK, BLOCK_HIGH + LOG_HIGH * 0.68 + 0.02, BLOCK_AHEAD],
  [LOG_SET, -LOG_THICK, BLOCK_HIGH + LOG_HIGH * 0.68, BLOCK_AHEAD],
  [1.56, -0.2, BLOCK_HIGH + LOG_HIGH * 0.8, BLOCK_AHEAD - 0.06],
  [1.98, 0, 0.92, 0.3],
  [3.55, 0, 0.78, 0.2],
  [4.1, -0.3, 0.8, 0.2],
  [LOG_TAKES, -0.34, 0.8, 0.12],
);
/** The palm's middle on the log's bark, above the log's own middle. */
const HELD_ABOVE = LOG_HIGH * 0.18;

const LEAN = amounts(
  [0, 0.06],
  [LOG_TAKEN, 0.86],
  [1.05, 0.52],
  [LOG_SET, 1.02],
  [2.02, 0.1],
  [2.52, -0.16],
  [2.64, 0.05, "sharp"],
  [LANDS, 0.84],
  [3.2, 0.86],
  [3.5, 0.72],
  [4.2, 0.1],
  [LOG_TAKES, 0.06],
);
const TWIST = amounts(
  [0, 0.04],
  [LOG_TAKEN, -0.62],
  [1.05, -0.3],
  [LOG_SET, 0.24],
  [2.02, 0.16],
  [2.52, 0.06],
  [LANDS, 0],
  [3.5, 0],
  [LOG_TAKES, 0.04],
);
const DROP = amounts(
  [0, 0.015],
  [LOG_TAKEN, 0.24],
  [1.05, 0.08],
  [LOG_SET, 0.17],
  [2.02, 0.02],
  [2.52, 0],
  [LANDS, 0.17],
  [3.2, 0.17],
  [4.2, 0.02],
  [LOG_TAKES, 0.015],
);
/** His weight comes forward to set the log down, and stays back when he strikes. */
const FORWARD = amounts(
  [0, 0],
  [LOG_TAKEN, 0.02],
  [LOG_SET, 0.24],
  [2.02, 0],
  [LANDS, -0.06],
  [3.5, -0.04],
  [LOG_TAKES, 0],
);

/** From the wrist to the middle of a closed hand: along the fingers, and out of the palm. */
const TO_GRIP = 0.082;
const OUT_OF_PALM = 0.03;

const grip = new Vector3();
const free = new Vector3();
const wrist = new Vector3();
const pole = new Vector3();
const fingers = new Vector3();
const palm = new Vector3();
const foot = new Vector3();
const facing = new Quaternion();
const onAxe = new Quaternion();
const onLog = new Quaternion();

/** One moment of splitting a log, and where that puts the axe and the log. */
export function chop(figure: Figure, time: number, into: Chopping): void {
  keyedPlace(BUTT, time, into.butt);
  keyedPlace(ALONG, time, into.along).normalize();
  keyedPlace(EDGE, time, into.edge);
  into.edge.subtractInPlace(into.along.scale(Vector3.Dot(into.edge, into.along))).normalize();

  const lean = keyed(LEAN, time);
  const twist = keyed(TWIST, time);
  figure.reset();
  figure.shift.set(0, -keyed(DROP, time), keyed(FORWARD, time) - Math.max(0, lean) * 0.12);
  figure.bend("pelvis", lean * 0.55, twist * 0.3);
  figure.bend("spine_01", lean * 0.25, twist * 0.25);
  figure.bend("spine_02", lean * 0.12, twist * 0.2);
  figure.bend("spine_03", lean * 0.18, twist * 0.3);
  figure.bend("neck_01", -lean * 0.15, -twist * 0.3);
  figure.bend("head", 0.18 - lean * 0.2, -twist * 0.4);
  figure.settle();
  for (const side of SIDES) {
    // One foot a little before the other, as anybody stands to a heavy tool.
    foot.set(outward(side) * 0.18, ANKLE, side === "l" ? 0.1 : -0.1);
    standOn(figure, side, foot, outward(side) * 0.22);
  }
  figure.settle();
  hold(figure, "r", into, keyed(RIGHT_HOLDS, time), 1);
  keyedPlace(FREE, time, free);
  hold(figure, "l", into, LEFT_HOLDS, keyed(GRIPS, time));
  figure.settle();

  if (time >= LOG_TAKEN && time < LOG_SET) {
    // The log goes where his palm is, not the other way about: it can never float.
    middleOfHand(figure, "l", into.log);
    into.log.x += LOG_THICK;
    into.log.y -= HELD_ABOVE;
  } else into.log.set(0, BLOCK_HIGH + LOG_HIGH / 2, BLOCK_AHEAD);
}

/** The middle of a closed hand, worked out from its bones. */
function middleOfHand(figure: Figure, side: Side, out: Vector3): Vector3 {
  const index = jointIndex(`hand_${side}`);
  const own = HANDS[side];
  out.copyFrom(own.fingers).scaleInPlace(TO_GRIP).addInPlace(own.palm.scale(OUT_OF_PALM));
  out.rotateByQuaternionToRef(figure.facing[index]!, out);
  return out.addInPlace(figure.at[index]!);
}

/**
 * Closes a hand round the axe's handle, or puts it `share` of the way there from where it
 * is when it is free. The handle runs across the palm.
 */
function hold(figure: Figure, side: Side, axe: Chopping, up: number, share: number): void {
  const x = outward(side);
  axe.along.scaleToRef(up, grip).addInPlace(axe.butt);
  // His knuckles look the way the blade does: down as he carries it, up as he lifts it, down as
  // it falls. So a hand turns with the axe, and never snaps from one side of it to the other.
  fingers.copyFrom(axe.edge);
  // Thumbs towards the head: the palms look at each other across the handle.
  Vector3.CrossToRef(axe.along, fingers, palm);
  if (side === "r") palm.scaleInPlace(-1);
  handFacing(side, fingers, palm, onAxe);
  facing.copyFrom(onAxe);
  if (share < 1) {
    Vector3.LerpToRef(free, grip, share, grip);
    // Free, the palm looks to the right, at the log it carries, and the fingers point ahead and down.
    fingers.set(0.12, -0.45, 0.9).normalize();
    handFacing(side, fingers, palm.set(-x, -0.1, 0.1).normalize(), onLog);
    Quaternion.SlerpToRef(onLog, onAxe, share, facing);
  }
  const own = HANDS[side];
  wrist.copyFrom(own.fingers).scaleInPlace(TO_GRIP).addInPlace(own.palm.scale(OUT_OF_PALM));
  wrist.rotateByQuaternionToRef(facing, wrist);
  grip.subtractToRef(wrist, wrist);
  figure.reach("arm", side, wrist, pole.set(x * 0.85, -0.75, -0.4));
  figure.settle();
  figure.face("arm", side, facing);
  figure.close(side, 0.5 + 0.35 * share);
}
