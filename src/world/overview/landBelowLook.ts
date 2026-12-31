import { SHADE_CELL } from "../light/terrainShade";
import { SEA_LEVEL } from "../terrain/terrainConstants";
import { COVERS_GROUND, SNOW_WHITE } from "../weather/snow/snowCover";
import { ABOVE_THE_SEA } from "../weather/snow/ice/iceShaders";
import {
  HIDES_IN,
  RELIEF_LOWEST,
  RELIEF_RANGE,
  RELIEF_STEEPEST,
  SHALLOWS,
} from "./paintLandPicture";

const f = (value: number): string => value.toFixed(3);

/** The numbers the two shaders share, written once so they cannot differ. */
export const LOOK = {
  seaLevel: f(SEA_LEVEL),
  reliefLowest: f(RELIEF_LOWEST),
  reliefRange: f(RELIEF_RANGE),
  reliefSteepest: f(RELIEF_STEEPEST),
  shallows: f(SHALLOWS),
  hidesIn: f(HIDES_IN),
  riversFrom: f(SEA_LEVEL + ABOVE_THE_SEA),
  /** Bare ice. */
  ice: "0.62, 0.73, 0.8",
  coversGround: f(COVERS_GROUND),
  snow: SNOW_WHITE,
  /** Metres from one cell of the mountains' shade to the next. */
  shadeCell: f(SHADE_CELL),
  /** The open sea from high up: between a wave's foot and its crest. */
  sea: "0.09, 0.29, 0.35",
  /** The most of the bed that water hides. */
  waterHides: "0.900",
  /** The most steps along a ray to the ground, and the halvings that then find it. */
  steps: "96",
  halvings: "5",
  /** The share of its height over the ground a ray may go on by, and the least, as a share of how far it has come. */
  strides: "0.6",
  leastStride: "0.005",
  /** Metres past which no land is looked for, only sea. */
  farthestLand: "16000.0",
  /** Metres of clear air that hide two thirds of what is behind them. */
  haze: "11000.0",
  /** How rough the sea is to the sun's glint: higher is a smaller, brighter one. */
  glint: "90.0",
} as const;
