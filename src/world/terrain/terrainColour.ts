import { lerp, smoothStep } from "../blend";

export type Rgb = readonly [number, number, number];

/** The same green the flat ground used, so grass blades still sit on their own colour. */
const GRASS: Rgb = [0.3, 0.44, 0.24];
const HIGH_GRASS: Rgb = [0.38, 0.4, 0.27];
const SAND: Rgb = [0.78, 0.72, 0.53];
const WET_SAND: Rgb = [0.55, 0.52, 0.4];
/** Shared with the flat sea floor beyond the grid, or the join shows as steps. */
export const DEEP: Rgb = [0.16, 0.24, 0.25];
const ROCK: Rgb = [0.47, 0.45, 0.42];
/** Last year's leaves and needles, under a closed roof of trees. */
const FOREST_FLOOR: Rgb = [0.2, 0.185, 0.11];
/** Earth pressed bare and hard by everyone who has walked it. */
const ROAD: Rgb = [0.44, 0.35, 0.24];

/** Rise per metre past which bare rock shows through, about 38 degrees. */
const ROCK_FROM = 0.62;
const ROCK_TO = 0.95;

/**
 * The colour of the ground at one vertex, from its height and how steep it is.
 *
 * `water` is the surface of the sea or river over this spot.
 *
 * Height decides the band — seabed, sand, meadow, upland — and steepness
 * overrides it with rock, which is how real hills look: grass holds on to
 * anything it can and loses the rest.
 *
 * `speckle` is a small per-vertex variation, between -1 and 1, that stops the
 * bands being ruled lines.
 *
 * `wood` is how much of a forest's floor lies here (`forestFloorAt`).
 *
 * `road` is how much of a road runs over this spot, 0 to 1: pressed dirt
 * laid over whatever the ground would otherwise be.
 */
export function terrainColour(
  height: number,
  water: number,
  steepness: number,
  speckle: number,
  wood: number,
  road: number,
  out: number[],
): void {
  // Measured from whatever water is here, so a riverbank gets the same sand
  // and wet shingle as the beach, at the river's own height.
  const above = height - water;
  let colour: Rgb;

  if (above < -0.2) {
    colour = blend(WET_SAND, DEEP, smoothStep(0, 6, -above));
  } else if (onShore(above, speckle)) {
    colour = SAND;
  } else {
    colour = blend(GRASS, HIGH_GRASS, smoothStep(35, 80, height));
    if (wood > 0) colour = blend(colour, FOREST_FLOOR, wood * (0.8 + speckle * 0.12));
  }

  colour = blend(colour, ROCK, rockShare(steepness));
  // The road goes on last: it is worn through whatever grew there.
  if (road > 0) colour = blend(colour, ROAD, roadCover(road, speckle));

  // No snow here: `snowGroundGlsl.ts` lays it on in the shader, because the
  // snow line comes down the slopes through the winter and these colours are
  // baked into the ground when a patch is built.

  out.push(colour[0], colour[1], colour[2], 1);
}

/**
 * The three rules that split the ground into sand, meadow, rock and road.
 * The ground's textures (`terrainSurface`) follow the same three, so a texture
 * never disagrees with the colour it lies on.
 */
export function onShore(above: number, speckle: number): boolean {
  return above < 1 + speckle * 0.3;
}

export function rockShare(steepness: number): number {
  return smoothStep(ROCK_FROM, ROCK_TO, steepness);
}

export function roadCover(road: number, speckle: number): number {
  return road * (0.85 + speckle * 0.1);
}

function blend(from: Rgb, to: Rgb, share: number): Rgb {
  return [lerp(from[0], to[0], share), lerp(from[1], to[1], share), lerp(from[2], to[2], share)];
}
