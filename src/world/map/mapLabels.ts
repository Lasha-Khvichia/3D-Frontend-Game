import { SETTLEMENTS } from "../houses/settlements";
import { MOUNTAIN_RANGES } from "../terrain/landRelief";
import { RIVER_COURSES } from "../terrain/rivers/riverCourses";

export type MapLabel = {
  readonly text: string;
  readonly x: number;
  readonly z: number;
  readonly kind: "settlement" | "river" | "mountain" | "region" | "sea";
};

/**
 * The mountains have no names anywhere else in the game; these are the map's,
 * in the same order as the ranges in `landRelief.ts`. Rename them here.
 */
const MOUNTAIN_NAMES = ["North Peaks", "South Peaks", "East Hills"];

/**
 * The Crescent's own names, from the design plan's map of Frisland, each
 * written on the land or water it names in the painted height map. Repaint
 * that map and these may need moving. The plan names no islet but the Isle
 * of Mists, which is seen once in seven years and is not painted.
 */
const CRESCENT_NAMES: readonly MapLabel[] = [
  { text: "The Wheatlands", x: 1100, z: -2400, kind: "region" },
  { text: "The Spine", x: 4500, z: 3850, kind: "mountain" },
  { text: "The Saltmarsh", x: 4620, z: 1550, kind: "region" },
  { text: "The Sound", x: 4500, z: 400, kind: "sea" },
  { text: "The Long Spit", x: 5600, z: -3550, kind: "region" },
];

/**
 * Every name written on the map, where it is written. Settlements and rivers
 * carry their names already; a river's is written half way along its course.
 * `painted`: the world is a painted one, the Crescent, with names of its own.
 */
export function mapLabels(painted: boolean): MapLabel[] {
  const title = (name: string): string =>
    name === "village" ? "The Village" : name.charAt(0).toUpperCase() + name.slice(1);
  return [
    ...SETTLEMENTS.map((place) => ({
      text: title(place.name),
      x: place.centreX,
      z: place.centreZ,
      kind: "settlement" as const,
    })),
    ...RIVER_COURSES.map((course) => {
      const [x, z] = course.points[Math.floor(course.points.length / 2)]!;
      return { text: title(course.name), x, z, kind: "river" as const };
    }),
    ...MOUNTAIN_RANGES.map((range, index) => ({
      text: MOUNTAIN_NAMES[index] ?? "Hills",
      x: range.x,
      z: range.z,
      kind: "mountain" as const,
    })),
    ...(painted ? CRESCENT_NAMES : []),
  ];
}
