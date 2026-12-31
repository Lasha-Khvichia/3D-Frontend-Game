/** Far adds cascades out to 150 m, for strong machines; no preset picks it. */
export type ShadowQuality = "off" | "low" | "high" | "far";
export type CloudQuality = "off" | "low" | "high";
/** Off is the plain painted ground, Low adds the scans' colour, High their relief too. */
export type GroundQuality = "off" | "low" | "high";
/** How near a model must be before its finer detail levels are drawn (`MODEL_REACH`). */
export type ModelQuality = "low" | "medium" | "high";
/** The world drawn small from behind you, or a piece of the painted world map. */
export type MiniMapStyle = "3d" | "2d";
export type QualityPreset = "low" | "medium" | "high" | "custom";

export type GameSettings = {
  /** Vertical field of view in degrees. Wider shows more and feels faster. */
  fieldOfView: number;
  /** Multiplier on the base look speed. 1 is the built-in feel. */
  mouseSensitivity: number;
  /** 0 removes the bounce entirely, 1 is full strength. */
  headBobStrength: number;
  invertLook: boolean;
  /** What a friend sees over your head, or "" for no name. */
  playerName: string;
  /** Holds the sun and moon still without pausing the game. */
  clockFrozen: boolean;
  /** Multiplies walking and running. The island is two kilometres across. */
  travelSpeed: number;
  /** Metres. Where the fog closes in, and past which nothing is built. */
  renderDistance: number;
  /** 0 silent to 1 full: every sound together. The ones after it are each a share of it. */
  soundVolume: number;
  /** Rain, hail, wind, leaves and thunder. */
  weatherVolume: number;
  /** Steps, jumps and landings, and pushing through deep snow. */
  footstepVolume: number;
  /** Waves on the beach, splashes, swimming, and the murmur under water. */
  waterVolume: number;
  /** Birds, crickets and boars. */
  animalVolume: number;
  /** Doors, shutters, their locks, creaking timbers and hearths. */
  houseVolume: number;
  /** The sword, the hoe, and the shovel with its snow. */
  toolVolume: number;
  /** The click of every button in the menus. */
  menuVolume: number;

  /** Fraction of the window actually rendered, then upscaled. */
  renderScale: number;
  /** Renders fewer pixels, down to 70%, while frames run slower than 60 a second. */
  autoResolution: boolean;
  /** God rays and the starburst glare. The most expensive thing on screen. */
  sunEffects: boolean;
  shadowQuality: ShadowQuality;
  /** Real 3D clouds. After the sun effects, the most expensive thing on screen. */
  clouds: CloudQuality;
  /** Photographed earth, grass, sand and rock on the ground (`GroundDetail`). */
  groundDetail: GroundQuality;
  /** Polygons in the models made in Blender, and how far off they are drawn. */
  modelDetail: ModelQuality;
  /** Set by the presets; becomes "custom" the moment you change one by hand. */
  qualityPreset: QualityPreset;

  // Performance: what makes frames cheaper. No preset touches these. The first two
  // leave the picture as it is, so they are on; the others change it a little.
  /** Reuses the commands that draw a mesh while nothing about it changes (`setFastDrawing`). */
  fastDrawing: boolean;
  /** Keeps what cannot reach the sky's shadow map out of it (`ShadowCasterFilter`). */
  skipUnseenShadows: boolean;
  /** On a fast screen, draws every second refresh or so, evenly, 60 a second or more. */
  steadyPace: boolean;
  /** Houses lose their shutters, beams and bolts nearer the player. */
  simplerHouses: boolean;
  /** Fewer blades of grass, each wider. */
  thinnerGrass: boolean;
  /** 2D draws nothing of the world a second time (`FlatMap`). */
  miniMapStyle: MiniMapStyle;
  /** The mini-map's picture is redrawn 8 times a second, not 20. */
  slowerMiniMap: boolean;
};

/** The switches of the menu's Performance section. */
export type FpsSaver =
  | "fastDrawing"
  | "skipUnseenShadows"
  | "steadyPace"
  | "simplerHouses"
  | "thinnerGrass"
  | "slowerMiniMap";

/** Every setting that is a volume. */
export type VolumeKey = Extract<keyof GameSettings, `${string}Volume`>;

export const SETTINGS_LIMITS = {
  fieldOfView: { min: 55, max: 100, step: 1 },
  mouseSensitivity: { min: 0.25, max: 3, step: 0.05 },
  headBobStrength: { min: 0, max: 1, step: 0.05 },
  renderScale: { min: 0.5, max: 1, step: 0.05 },
  travelSpeed: { min: 1, max: 8, step: 0.5 },
  renderDistance: { min: 300, max: 1200, step: 50 },
  /** The most is the loudness the game is balanced at, so no mix of them can hurt. */
  volume: { min: 0, max: 1, step: 0.05 },
} as const;

export const DEFAULT_SETTINGS: GameSettings = {
  fieldOfView: 70,
  mouseSensitivity: 1,
  headBobStrength: 1,
  invertLook: false,
  playerName: "",
  clockFrozen: false,
  travelSpeed: 1,
  // The furthest, which is also exactly the view the island had before it was
  // a setting. Lowering it is for machines that need the frames.
  renderDistance: 1200,
  soundVolume: 0.7,
  weatherVolume: 1,
  footstepVolume: 1,
  waterVolume: 1,
  animalVolume: 1,
  houseVolume: 1,
  toolVolume: 1,
  menuVolume: 1,
  renderScale: 1,
  autoResolution: true,
  sunEffects: true,
  shadowQuality: "high",
  clouds: "high",
  groundDetail: "high",
  modelDetail: "high",
  qualityPreset: "high",
  fastDrawing: true,
  skipUnseenShadows: true,
  steadyPace: false,
  simplerHouses: false,
  thinnerGrass: false,
  miniMapStyle: "3d",
  slowerMiniMap: false,
};

/** Changing any of these by hand drops the preset to "custom". */
export const GRAPHICS_KEYS = [
  "renderScale",
  "sunEffects",
  "shadowQuality",
  "clouds",
  "groundDetail",
  "modelDetail",
] as const;

/**
 * What each preset means. Choosing one writes these values. Even the low
 * preset keeps clouds, at a quarter of the screen's resolution: a sky with
 * none reads as broken, not as fast. It keeps the ground's colour scans too,
 * which cost one texture read a pixel on most of the ground; only their
 * relief, a second read and the bumps, waits for High.
 */
export const QUALITY_PRESETS: Record<
  Exclude<QualityPreset, "custom">,
  Pick<GameSettings, (typeof GRAPHICS_KEYS)[number]>
> = {
  low: {
    renderScale: 0.6,
    sunEffects: false,
    shadowQuality: "off",
    clouds: "low",
    groundDetail: "low",
    modelDetail: "low",
  },
  medium: {
    renderScale: 0.8,
    sunEffects: false,
    shadowQuality: "low",
    clouds: "low",
    groundDetail: "low",
    modelDetail: "medium",
  },
  high: {
    renderScale: 1,
    sunEffects: true,
    shadowQuality: "high",
    clouds: "high",
    groundDetail: "high",
    modelDetail: "high",
  },
};
