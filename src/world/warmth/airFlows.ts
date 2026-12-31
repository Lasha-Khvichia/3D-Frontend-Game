/**
 * How much air moves, and which way, when some of it is warmer than the rest.
 * Warm air is lighter: everything here follows from that. Cubic metres a
 * second throughout, and temperatures in degrees Celsius.
 */

const GRAVITY = 9.81;
const FREEZING_IN_KELVIN = 273.15;
/** Joules that warm a cubic metre of air by one degree. */
export const AIR_HOLDS = 1230;

/** How much a rising plume draws in on its way: measured in tanks of water and in rooms alike. */
const PLUME_DRAWS_IN = 0.105;

/**
 * The air a fire has carried up by the time its plume is `height` metres over
 * it. The plume grows as it climbs, because it takes the cooler air beside it
 * along (Morton, Taylor and Turner, 1956).
 */
export function plumeFlow(watts: number, height: number, temperature: number): number {
  const buoyancy = (GRAVITY * watts) / (AIR_HOLDS * (temperature + FREEZING_IN_KELVIN));
  return PLUME_DRAWS_IN * Math.cbrt(buoyancy) * Math.max(0, height) ** (5 / 3);
}

/** What one opening does: how big it is, and how hard warmth, wind and restless air drive it. */
const BY_WIND = 0.001;
const BY_WARMTH = 0.0035;
const RESTLESS = 0.01;

/**
 * Metres a second at which air goes through an opening in a wall, each way at
 * once: warm out at the top and cold in at the bottom, or the other way about
 * when it is warmer outside (de Gids and Phaff, 1982). `wind` is that which
 * reaches it.
 */
export function openingSpeed(height: number, warmer: number, wind: number): number {
  return Math.sqrt(BY_WIND * wind * wind + BY_WARMTH * height * Math.abs(warmer) + RESTLESS);
}

/** Metres a second at which air cooled by a wall sinks along it, for each cube root of a degree. */
const WALL_CHILLS = 0.0009;

/** The air that cools against this many square metres of wall, and sinks to the floor. */
export function sinkingFlow(area: number, warmer: number): number {
  return WALL_CHILLS * area * Math.cbrt(Math.max(0, warmer));
}
