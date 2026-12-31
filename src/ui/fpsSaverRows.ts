import type { FpsSaver, MiniMapStyle } from "../settings/gameSettings";

/** The mini-map: the world drawn small, or a piece of the painted map. */
export const MINI_MAP_STYLES: readonly { value: MiniMapStyle; label: string }[] = [
  { value: "3d", label: "3D" },
  { value: "2d", label: "2D" },
];

/** One switch of the Performance section, and one line on what it does. */
export type SaverRow = { readonly key: FpsSaver; readonly label: string; readonly about: string };

export const SAME_PICTURE: readonly SaverRow[] = [
  {
    key: "fastDrawing",
    label: "Fast drawing",
    about: "Reuses drawing commands. Works on WebGPU only.",
  },
  {
    key: "skipUnseenShadows",
    label: "Skip unseen shadows",
    about: "Leaves out what casts no shadow near you.",
  },
];

export const SMALL_CHANGES: readonly SaverRow[] = [
  {
    key: "steadyPace",
    label: "Steady frames",
    about: "For fast screens (120 Hz or more). Never under 60.",
  },
  {
    key: "simplerHouses",
    label: "Simpler far houses",
    about: "Shutters and beams are drawn only when near.",
  },
  {
    key: "thinnerGrass",
    label: "Thinner grass",
    about: "Fewer and wider blades. For weak graphics cards.",
  },
  {
    key: "slowerMiniMap",
    label: "Slower mini-map",
    about: "Redrawn 8 times a second, not 20. In 2D it makes no difference.",
  },
];
