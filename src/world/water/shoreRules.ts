import { atSeaDepth, openShare } from "../weather/snow/ice/iceHour";
import { snowField } from "../weather/snow/snowField";
import { waterField } from "./waterField";

/** The most a wave rises over still water, as a share of the depth under it: past this it breaks. */
export const BREAKS_AT = 0.42;
/** The wash up the beach: its radians a metre along x and z, and metres of depth it dies away over. */
export const WASH_ALONG_X = 0.023;
export const WASH_ALONG_Z = 0.019;
export const WASH_DEPTH = 1.2;

/**
 * How much of its open height a wave keeps in `depth` metres of water: all of
 * it far out, less and less over the shallows, none at the shore and none
 * under ice. This is what keeps a storm off the land. `waterGlsl.ts` has the
 * same rule.
 */
export function waveShareAt(depth: number): number {
  const most = BREAKS_AT * Math.max(0, depth);
  const kept = most / Math.sqrt(most * most + waterField.rise * waterField.rise + 1e-6);
  return kept * openSeaAt(depth);
}

/** Share of the sea left open by its ice where it is this deep. */
export function openSeaAt(depth: number): number {
  return openShare(atSeaDepth(snowField.seaIce, depth));
}

/** Metres the wash rises and falls at the water's edge, for a sea this high. */
export function washSize(seaHeight: number): number {
  return 0.03 + 0.02 * seaHeight;
}

/** The slow wash up and down the beach: strongest at the edge, gone in deeper water. */
export function swashAt(x: number, z: number, depth: number): number {
  const turn = waterField.swashPhase + x * WASH_ALONG_X - z * WASH_ALONG_Z;
  const reach = waterField.swash * Math.exp(-Math.max(0, depth) / WASH_DEPTH);
  return reach * Math.sin(turn) * openSeaAt(depth);
}
