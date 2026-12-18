import type { RiverCourse } from "./riverCourses";
import type { RiverProfile } from "./riverProfile";
import type { RiverPoint } from "./traceRiver";

/** Side of the squares the river's points are filed under, for finding the nearest quickly. */
const BUCKET = 16;

/**
 * A river decided: its course, its points every four metres, its profile, and
 * an index of which points reach which ground. All a tile of ground needs to
 * cut the river's channel into itself, without the rest of the island.
 */
export type PlannedRiver = {
  readonly course: RiverCourse;
  readonly points: readonly RiverPoint[];
  readonly profile: RiverProfile;
  /** How far from each point its channel and valley reach. */
  readonly reach: Float64Array;
  /** The squares over the river's box: where each one's points start in `filed`, and end at the next. */
  readonly firstFiled: Int32Array;
  /** Point numbers, square by square, earliest first within each. */
  readonly filed: Int32Array;
  /** The corner of the box everything the river touches lies in, in squares. */
  readonly bucketX: number;
  readonly bucketZ: number;
  readonly bucketsAcross: number;
  readonly bucketsDown: number;
};

/** The point of a river nearest a sample, and how far it is. */
export type RiverHit = { index: number; distance: number };

export function planRiver(
  course: RiverCourse,
  points: readonly RiverPoint[],
  profile: RiverProfile,
): PlannedRiver {
  const reach = new Float64Array(points.length);
  let low = { x: Infinity, z: Infinity };
  let high = { x: -Infinity, z: -Infinity };
  points.forEach((point, index) => {
    const own = (profile.halfWidth[index] ?? 0) + (profile.valley[index] ?? 0) + 1;
    reach[index] = own;
    low = { x: Math.min(low.x, point.x - own), z: Math.min(low.z, point.z - own) };
    high = { x: Math.max(high.x, point.x + own), z: Math.max(high.z, point.z + own) };
  });
  const bucketX = bucketOf(low.x);
  const bucketZ = bucketOf(low.z);
  const bucketsAcross = bucketOf(high.x) - bucketX + 1;
  const bucketsDown = bucketOf(high.z) - bucketZ + 1;

  // Each point is filed under every square its reach overlaps, in point order.
  const lists: number[][] = Array.from({ length: bucketsAcross * bucketsDown }, () => []);
  points.forEach((point, index) => {
    const own = reach[index] ?? 0;
    for (let bz = bucketOf(point.z - own); bz <= bucketOf(point.z + own); bz += 1) {
      for (let bx = bucketOf(point.x - own); bx <= bucketOf(point.x + own); bx += 1) {
        lists[(bz - bucketZ) * bucketsAcross + (bx - bucketX)]?.push(index);
      }
    }
  });
  const firstFiled = new Int32Array(lists.length + 1);
  lists.forEach((list, square) => {
    firstFiled[square + 1] = (firstFiled[square] ?? 0) + list.length;
  });
  const filed = Int32Array.from(lists.flat());
  return {
    course,
    points,
    profile,
    reach,
    firstFiled,
    filed,
    bucketX,
    bucketZ,
    bucketsAcross,
    bucketsDown,
  };
}

/**
 * Finds the river point nearest (x, z) among those whose reach covers it, and
 * says whether there was one. A tie goes to the earlier point along the river,
 * exactly as when the whole grid was cut at once.
 */
export function nearestPoint(river: PlannedRiver, x: number, z: number, hit: RiverHit): boolean {
  const across = bucketOf(x) - river.bucketX;
  const down = bucketOf(z) - river.bucketZ;
  if (across < 0 || down < 0 || across >= river.bucketsAcross || down >= river.bucketsDown) {
    return false;
  }
  const square = down * river.bucketsAcross + across;
  const end = river.firstFiled[square + 1] ?? 0;
  hit.index = -1;
  hit.distance = Infinity;
  for (let at = river.firstFiled[square] ?? 0; at < end; at += 1) {
    const index = river.filed[at] ?? 0;
    const point = river.points[index]!;
    const distance = Math.hypot(x - point.x, z - point.z);
    if (distance > (river.reach[index] ?? 0)) continue;
    if (distance < hit.distance) {
      hit.distance = distance;
      hit.index = index;
    }
  }
  return hit.index >= 0;
}

function bucketOf(metres: number): number {
  return Math.floor(metres / BUCKET);
}
