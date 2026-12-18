import type { GridExtent } from "./gridExtent";
import { GridSurface } from "./GridSurface";
import type { PaintedLand } from "./paintedLand";
import { planRiver, type PlannedRiver } from "./rivers/plannedRiver";
import type { RiverCourse } from "./rivers/riverCourses";
import { riverProfile } from "./rivers/riverProfile";
import { planSpringHill, reachIntoHill, type SpringHill } from "./rivers/springHill";
import { traceRiver } from "./rivers/traceRiver";
import { shapeSample, type LandPlan, type ShapedSample } from "./shapeGround";
import { terrainHeightAt } from "./terrainHeight";

/**
 * Decides the island's springs and rivers, without building its ground.
 *
 * The order is the island's own. Every hill goes up before any channel is cut,
 * and each river is measured on the ground as the rivers before it left it:
 * a hill's height is set from the ground at its spring, and a river's level
 * from the lowest ground across its width all the way down. The ground for
 * those few thousand points is worked out one sample at a time, with the plan
 * as it stands so far.
 */
export function planLand(
  extent: GridExtent,
  painted: PaintedLand | null,
  courses: readonly RiverCourse[],
): LandPlan {
  const traced = courses.map((course, index) => ({
    course,
    ...reachIntoHill(traceRiver(course, index * 13.7)),
  }));
  const hills: SpringHill[] = [];
  const rivers: PlannedRiver[] = [];
  const ground = new GroundSoFar({ extent, painted, hills, rivers });

  for (const { points, mouth } of traced) {
    const spring = points[mouth]!;
    hills.push(planSpringHill(spring, ground.heightAt(spring.x, spring.z)));
    ground.forgetShaped();
  }
  for (const { course, points, mouth } of traced) {
    rivers.push(planRiver(course, points, riverProfile(ground, course, points, mouth)));
    ground.forgetShaped();
  }
  return { extent, painted, hills, rivers };
}

/** The ground with only the hills and rivers planned so far, worked out a sample at a time. */
class GroundSoFar extends GridSurface {
  private readonly grown = new Map<number, number>();
  private readonly shaped = new Map<number, number>();
  private readonly found: ShapedSample = { height: 0, river: -Infinity };

  constructor(private readonly plan: LandPlan) {
    super(plan.extent);
  }

  /** Called whenever the plan grows: the shaped ground it remembers is out of date. */
  forgetShaped(): void {
    this.shaped.clear();
  }

  protected stored(column: number, row: number): number {
    const key = row * this.columns + column;
    const known = this.shaped.get(key);
    if (known !== undefined) return known;
    shapeSample(column, row, this.raw, this.plan, this.found);
    this.shaped.set(key, this.found.height);
    return this.found.height;
  }

  private readonly raw = (column: number, row: number): number => {
    const c = Math.min(this.columns - 1, Math.max(0, column));
    const r = Math.min(this.rows - 1, Math.max(0, row));
    const key = r * this.columns + c;
    const known = this.grown.get(key);
    if (known !== undefined) return known;
    const height = Math.fround(terrainHeightAt(this.xOf(c), this.zOf(r), this.plan.painted));
    this.grown.set(key, height);
    return height;
  };
}
