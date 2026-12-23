import type { RenderBackend } from "../core/createEngine";
import { dateAt, type CalendarDate } from "../world/calendar/calendar";
import type { Forecast } from "../world/weather/forecast";
import type { Stack } from "../items/slots";
import type { WeatherKind } from "../world/weather/weatherKinds";
import type { SlotSummary } from "../save/slotSummary";

/** Everything the game publishes to React. Game -> React, one way. */
export type GameStats = {
  backend: RenderBackend | "unknown";
  fps: number;
  drawCalls: number;
  frameTimeMs: number;
  /** Share of the chosen resolution being drawn: below 1 while auto resolution holds the frame rate. */
  resolutionShare: number;
  /** In-game hour, 0 to 24. */
  timeOfDayHours: number;
  date: CalendarDate;
  /** Degrees Celsius where the player stands. */
  airTemperature: number;
  /** What the sky is doing: "Fair", "Rain", "Blizzard", "Purple sky". */
  weather: string;
  /** The weather the menu is holding, for testing; "auto" lets it run. */
  weatherHeld: WeatherKind | "auto";
  /** What tomorrow brings, worked out from the date. */
  forecast: Forecast | null;
  /** The mini-map only exists in first person. */
  firstPerson: boolean;
  /** True while the pause menu is up and the world is frozen. */
  paused: boolean;
  /** Why the game could not start at all, or "" when it did. */
  startFailure: string;
  /** What the loading screen says, how far along its bar is (0 to 1), and whether the world is ready. */
  loading: { readonly stage: string; readonly share: number; readonly done: boolean };
  /** The player's health, 0 to 100, in whole points. */
  health: number;
  /** Whether the screen is black, knocked out or asleep, and the words on it. */
  blackout: { readonly dark: boolean; readonly words: string };
  /** Why the browser refused the mouse, or "" when it has not. */
  pointerLockRefused: string;
  /** What the player can do with whatever they are standing next to. */
  interactionPrompt: string;
  /** A message the world has for the player, shown large for a few seconds. */
  notice: string;
  /** Every slot the player is carrying, bar then bag then off hand then belt. */
  inventory: readonly Stack[];
  /** Which slot of the bar the main hand holds. */
  chosenSlot: number;
  /** Where the player stands and faces, published when the world map opens. */
  playerPose: { readonly x: number; readonly z: number; readonly yaw: number } | null;
  /** Every save slot, as the Saves section lists them. */
  saves: readonly SlotSummary[];
  /** The slot being played. */
  activeSave: number;
  /** Why this game will not be kept, or "" when it will. */
  saveRefused: string;
  /** What happened to the last file imported. */
  saveMessage: string;
};

/** Everything React asks the game to do. React -> game, one way. */
export type OverlayCommand =
  | { readonly type: "toggle-inspector" }
  | { readonly type: "set-time-of-day"; readonly hour: number }
  | { readonly type: "set-date"; readonly dayOfYear: number }
  | { readonly type: "set-weather"; readonly kind: WeatherKind | "auto" }
  | { readonly type: "resume" }
  | { readonly type: "open-map" }
  | { readonly type: "choose-slot"; readonly slot: number }
  | { readonly type: "move-item"; readonly from: number; readonly to: number }
  | { readonly type: "reset-game" }
  | { readonly type: "play-save"; readonly slot: number }
  | { readonly type: "delete-save"; readonly slot: number }
  | { readonly type: "export-save"; readonly slot: number }
  | { readonly type: "import-save"; readonly slot: number; readonly text: string };

export const EMPTY_STATS: GameStats = {
  backend: "unknown",
  fps: 0,
  drawCalls: 0,
  frameTimeMs: 0,
  resolutionShare: 1,
  timeOfDayHours: 0,
  date: dateAt(0),
  airTemperature: 0,
  weather: "",
  weatherHeld: "auto",
  forecast: null,
  firstPerson: true,
  paused: true,
  startFailure: "",
  loading: { stage: "Loading", share: 0, done: false },
  health: 100,
  blackout: { dark: false, words: "" },
  pointerLockRefused: "",
  interactionPrompt: "",
  notice: "",
  inventory: [],
  chosenSlot: 0,
  playerPose: null,
  saves: [],
  activeSave: 1,
  saveRefused: "",
  saveMessage: "",
};
