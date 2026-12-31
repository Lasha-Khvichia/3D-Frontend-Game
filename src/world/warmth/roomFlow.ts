import { clamp01 } from "../blend";
import { openingSpeed } from "./airFlows";
import type { AiredRoom } from "./HouseAir";

type Flow = { x: number; y: number; z: number };
type Point = { readonly x: number; readonly y: number; readonly z: number };

/** Metres a second of the slow turning of a whole room over a full fire, and the watts of one. */
const TURNS = 0.2;
const FULL_FIRE = 2700;
/** Metres a second over the fire itself, and how wide that stream is. */
const OVER_THE_FIRE = 0.85;
const STREAM = 0.42;
/** Metres of air the turning fills, floor to rafters. */
const TALL = 3.4;
/** The middle of the stream at a door runs faster than the whole of it, and dies out in so many metres. */
const MID_STREAM = 1.6;
const DIES_OUT = 2.6;
/** Metres a second at which cold air drops from a sill, and how near the wall. */
const FALLS = 0.5;
const FALLS_WITHIN = 0.6;

/**
 * Which way the air goes at a point in a room, written into `out`, in metres
 * a second. Up over the fire, away under the roof, down the wall across from
 * it and back along the floor; and in at the bottom of an open door and out
 * at its top. It is what the dust and the mist are drawn by: the
 * temperatures are `RoomAir`'s and do not come from this.
 */
export function flowAt(room: AiredRoom, at: Point, outside: number, out: Flow): void {
  const { across, hearth } = room;
  const { firePoint } = hearth;
  out.x = out.y = out.z = 0;
  const fire = Math.cbrt(room.air.shines / FULL_FIRE);
  if (fire > 0.05) {
    const [x, z] = [at.x - firePoint.x, at.z - firePoint.z];
    const along = clamp01((x * across.x + z * across.z) / across.far) * Math.PI;
    const up = clamp01(at.y / TALL) * Math.PI;
    const flat = -TURNS * fire * (across.far / TALL) * Math.sin(along) * Math.cos(up);
    out.x = across.x * flat;
    out.z = across.z * flat;
    const near = Math.exp(-(x * x + z * z) / (STREAM * STREAM));
    out.y = TURNS * fire * Math.cos(along) * Math.sin(up) + OVER_THE_FIRE * fire * near;
  }
  for (let i = 0; i < room.holes.length; i += 1) {
    if (room.holes[i]!.openShare > 0) throughHole(room, i, at, outside, out);
  }
}

function throughHole(room: AiredRoom, index: number, at: Point, outside: number, out: Flow): void {
  const { width, height, sill, openShare, wind } = room.holes[index]!;
  const { centre, outward, along } = room.leaves[index]!.opening;
  const [x, z] = [at.x - centre.x, at.z - centre.z];
  const into = -(x * outward.x + z * outward.z);
  const side = (x * along.x + z * along.z) / width;
  const near = Math.exp(-Math.abs(into) / DIES_OUT - side * side);
  if (near < 0.03) return;
  const warmer = room.air.at(sill + height / 2) - outside;
  const speed = MID_STREAM * openingSpeed(height, warmer, wind) * openShare * near;
  // -1 at the foot of the opening, where the cold comes in, to 1 at its top.
  const foot = Math.sign(warmer) * Math.min(1, Math.max(-1, ((at.y - sill) / height) * 2 - 1));
  out.x += outward.x * speed * foot;
  out.z += outward.z * speed * foot;
  if (warmer > 0 && into > 0 && at.y < sill + height / 2) {
    out.y -= FALLS * near * openShare * clamp01(1 - into / FALLS_WITHIN) * clamp01(at.y / 0.4);
  }
}
