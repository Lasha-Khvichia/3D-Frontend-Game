import { HOUSE_SHAPES } from "../houses/houseShapes";
import { ALL_HOUSES, SETTLEMENTS } from "../houses/settlements";
import type { HeightGrid } from "../terrain/HeightGrid";
import { GRID_SPACING, SEA_LEVEL } from "../terrain/terrainConstants";
import { markShore } from "./markShore";

/** Metres a side of one square the roads are worked out on. */
export const ROUTE_CELL = 16;
/** Metres either side of a bridge that a road may cross water. */
const BRIDGE_REACH = 20;
/** Water deeper than this is not road-making country. */
const WET = 0.06;
/** Ground below this is the beach and the sea's edge; roads keep off it. */
const TOO_LOW = SEA_LEVEL + 0.8;
/** The nine places in a square a road is asked about: a river can hide between fewer. */
const HALF = ROUTE_CELL / 2;
const CORNERS = [-HALF, 0, HALF].flatMap((acrossX) =>
  [-HALF, 0, HALF].map((acrossZ) => [acrossX, acrossZ] as const),
);

/** Metres kept clear of a house. */
const ROUND_A_HOUSE = 4;
/**
 * Metres of country surveyed past the outermost settlement, for a road to
 * swing round a hill or a bay on its way. On today's island this reaches past
 * the grid on every side, so the whole grid is surveyed, as it always was.
 */
const ROAD_MARGIN = 1200;

/** The land as the road-maker sees it: how high each square is, and which may not be used. */
export type RoadCountry = {
  /** The middle of the first square, west and south. */
  readonly originX: number;
  readonly originZ: number;
  readonly columns: number;
  readonly rows: number;
  readonly height: Float32Array;
  readonly blocked: Uint8Array;
  /** True where a road may cross water: the decks of the bridges. */
  readonly bridged: Uint8Array;
  /** True for dry squares next to water: passable, but a road keeps off them where it can. */
  readonly shore: Uint8Array;
};

/** Where the middle of a square is, east and north. */
export function xOfColumn(country: RoadCountry, column: number): number {
  return country.originX + column * ROUTE_CELL;
}
export function zOfRow(country: RoadCountry, row: number): number {
  return country.originZ + row * ROUTE_CELL;
}

/** The column and row a world position falls in, which may be off the survey. */
export function columnOf(country: RoadCountry, x: number): number {
  return Math.round((x - country.originX) / ROUTE_CELL);
}
export function rowOf(country: RoadCountry, z: number): number {
  return Math.round((z - country.originZ) / ROUTE_CELL);
}

/**
 * The squares to survey along one axis: from the grid's first sample, every
 * `ROUTE_CELL`, cut to the settlements' reach plus `ROAD_MARGIN`.
 */
function surveyAxis(
  gridOrigin: number,
  gridSamples: number,
  settled: readonly [number, number],
): { origin: number; count: number } {
  const last = Math.ceil(((gridSamples - 1) * GRID_SPACING) / ROUTE_CELL);
  const first = Math.max(0, Math.floor((settled[0] - ROAD_MARGIN - gridOrigin) / ROUTE_CELL));
  const end = Math.min(last, Math.ceil((settled[1] + ROAD_MARGIN - gridOrigin) / ROUTE_CELL));
  return { origin: gridOrigin + first * ROUTE_CELL, count: end - first + 1 };
}

/** The westmost and eastmost reach of any settlement's level ground, or the same south to north. */
function settledReach(along: "x" | "z"): [number, number] {
  const reaches = SETTLEMENTS.map((settlement) => {
    const centre = along === "x" ? settlement.centreX : settlement.centreZ;
    return [centre - settlement.clearance, centre + settlement.clearance] as const;
  });
  return [Math.min(...reaches.map(([low]) => low)), Math.max(...reaches.map(([, high]) => high))];
}

/**
 * Surveys the land for road building: the height of every square, and the
 * squares no road may cross — deep water away from a bridge, the sea's edge,
 * and the ground somebody's house stands on.
 */
export function roadCountry(
  grid: HeightGrid,
  waterDepthAt: (x: number, z: number) => number,
  crossings: readonly { x: number; z: number }[],
): RoadCountry {
  const across = surveyAxis(grid.extent.originX, grid.columns, settledReach("x"));
  const down = surveyAxis(grid.extent.originZ, grid.rows, settledReach("z"));
  const columns = across.count;
  const rows = down.count;
  const height = new Float32Array(columns * rows);
  const blocked = new Uint8Array(columns * rows);
  const bridged = new Uint8Array(columns * rows);
  const houses = ALL_HOUSES.map((house) => {
    const shape = HOUSE_SHAPES[house.blueprint.name as keyof typeof HOUSE_SHAPES];
    return {
      x: house.centreX,
      z: house.centreZ,
      halfX: (shape?.width ?? 6) / 2 + ROUND_A_HOUSE,
      halfZ: (shape?.depth ?? 6) / 2 + ROUND_A_HOUSE,
    };
  });

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const at = row * columns + column;
      const x = across.origin + column * ROUTE_CELL;
      const z = down.origin + row * ROUTE_CELL;
      const ground = grid.heightAt(x, z);
      height[at] = ground;
      const onABridge = crossings.some((c) => Math.hypot(c.x - x, c.z - z) < BRIDGE_REACH);
      bridged[at] = onABridge ? 1 : 0;
      // The whole square, not its middle: a river narrower than a square can
      // slip between two dry middles, and a road would step straight over it.
      const wet = CORNERS.some(
        ([acrossX, acrossZ]) => waterDepthAt(x + acrossX, z + acrossZ) > WET,
      );
      const inAHouse = houses.some(
        (h) => Math.abs(x - h.x) < h.halfX && Math.abs(z - h.z) < h.halfZ,
      );
      blocked[at] = (wet && !onABridge) || ground < TOO_LOW || inAHouse ? 1 : 0;
    }
  }
  const shore = markShore(columns, rows, blocked, bridged);
  return {
    originX: across.origin,
    originZ: down.origin,
    columns,
    rows,
    height,
    blocked,
    bridged,
    shore,
  };
}
