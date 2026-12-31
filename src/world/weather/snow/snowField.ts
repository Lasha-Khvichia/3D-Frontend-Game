import type { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { PERMANENT_DEPTH, PERMANENT_EDGE, PERMANENT_LINE, SNOWY_RANGES } from "./snowCover";
import { SNOW_BANDS } from "./snowDepth";

/** One vec4 a range for the shader: where each snowy range is and how far it reaches. */
const ranges = SNOWY_RANGES.flatMap((range) => [range.x, range.z, range.radius, 0]);

/** This step's lying snow, shared with the materials that show it. `SnowGround` sets it. */
export const snowField = {
  /** Metres of snow at each height band, from the sea upward (`snowDepth.ts`). */
  deep: new Array<number>(SNOW_BANDS).fill(0),
  /** Metres of ice on a river at each height band. */
  ice: new Array<number>(SNOW_BANDS).fill(0),
  /** Metres of ice on the sea, and degrees of its water, over each depth (`SEA_DEPTHS`). */
  seaIce: [0, 0, 0, 0] as [number, number, number, number],
  seaWater: [0, 0, 0, 0] as [number, number, number, number],
  /** Metres of snow this game hour brings or takes at each height band. */
  growth: new Array<number>(SNOW_BANDS).fill(0),
  /** The cap that never melts: where it starts, how far it fades in, how deep it lies. */
  cap: { line: PERMANENT_LINE, edge: PERMANENT_EDGE, depth: PERMANENT_DEPTH },
  ranges,
  /** What has been trodden, dug and piled round the player. Null until the snow is built. */
  press: null as RawTexture | null,
  /** The two clocks its levels are counted from (`PressedSnow`). */
  filled: 0,
  settled: 0,
  /** Where the player is: the snow is drawn standing round them, and painted further off. */
  middle: { x: 0, z: 0 },
};
