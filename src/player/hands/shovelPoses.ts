import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { HandPlace } from "./handPlaces";
import type { ShovelWork } from "./ShovelWork";

const SCALE = 0.6;

type Triple = readonly [number, number, number];
type Pose = { readonly at: Triple; readonly turn: Triple };
/** One moment of a movement: when, where the shovel is, and how it is turned. */
type Moment = Pose & { readonly t: number };

const REST: Pose = { at: [0.27, -0.06, 0.88], turn: [0.25, -0.35, -0.7] };
const LOADED: Pose = { at: [0.17, -0.27, 0.72], turn: [-1.24, -0.06, 0.05] };

/** Swung round to the front, driven in, levered back, and lifted. */
const DIG: readonly Moment[] = [
  { t: 0, ...REST },
  { t: 0.24, at: [0.2, -0.16, 0.72], turn: [-0.72, -0.12, 0] },
  { t: 0.44, at: [0.14, -0.36, 1.02], turn: [-0.86, -0.04, 0] },
  { t: 0.62, at: [0.14, -0.38, 0.86], turn: [-1.2, 0, 0] },
  { t: 1, ...LOADED },
];
/** Drawn back, swung up and out, turned over, and brought home. */
const THROW: readonly Moment[] = [
  { t: 0, ...LOADED },
  { t: 0.22, at: [0.22, -0.38, 0.56], turn: [-1.12, 0.12, 0.1] },
  { t: 0.45, at: [0.12, -0.12, 0.94], turn: [-1.78, -0.1, 0.2] },
  { t: 0.62, at: [0.1, -0.06, 0.96], turn: [-1.86, -0.2, 0.75] },
  { t: 1, ...REST },
];

const at = new Vector3();
const turn = new Vector3();
const place: HandPlace = { at, turn, scale: SCALE };

/** Where the shovel is held at this moment of its work. */
export function shovelPose(work: ShovelWork): HandPlace {
  if (work.phase === "dig") return along(DIG, work.progress);
  if (work.phase === "throw") return along(THROW, work.progress);
  const still = work.phase === "loaded" ? LOADED : REST;
  at.set(...still.at);
  turn.set(...still.turn);
  return place;
}

/** Between the two moments round `t`, eased at both. */
function along(moments: readonly Moment[], t: number): HandPlace {
  const next = Math.max(
    1,
    moments.findIndex((moment) => moment.t >= t),
  );
  const [from, to] = [moments[next - 1]!, moments[next]!];
  const share = (t - from.t) / (to.t - from.t);
  const eased = share * share * (3 - 2 * share);
  const mix = (a: number, b: number): number => a + (b - a) * eased;
  at.set(mix(from.at[0], to.at[0]), mix(from.at[1], to.at[1]), mix(from.at[2], to.at[2]));
  turn.set(
    mix(from.turn[0], to.turn[0]),
    mix(from.turn[1], to.turn[1]),
    mix(from.turn[2], to.turn[2]),
  );
  return place;
}
