import type { RenderBackend } from "../core/createEngine";
import { dateAt, type CalendarDate } from "../world/calendar/calendar";
import type { Forecast } from "../world/weather/forecast";
import type { Stack } from "../items/slots";
import type { WeatherKind } from "../world/weather/weatherKinds";
import type { SlotSummary } from "../save/slotSummary";
import { ALONE, type OnlineStatus } from "../online/onlineStatus";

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
  /** Degrees Celsius at the player's face, and at their feet where a room is much colder there. */
  airTemperature: number;
  floorTemperature: number | null;
  /** What it feels like: with the wind, wet clothes, the sun and a fire. */
  feltTemperature: number;
  /** How warm the player is, 0 to 100, and whether their clothes are wet. */
  bodyWarmth: number;
  isWet: boolean;
  /** Centimetres of snow where the player stands, and the millimetres each real second adds or takes. */
  snowDepth: number;
  snowGrowth: number;
  /** Kilograms of the player with all they carry, and how many centimetres that sinks into the snow here. */
  weight: number;
  snowSinks: number;
  /** Centimetres of ice on the rivers at the village's height, and on the sea by the beach. */
  riverIce: number;
  seaIce: number;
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
  /** What somebody is saying to the player, or null. */
  speech: { readonly who: string; readonly words: string } | null;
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
  /** Playing with a friend: how far it has come. */
  online: OnlineStatus;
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
  | { readonly type: "import-save"; readonly slot: number; readonly text: string }
  | { readonly type: "online-invite" }
  | { readonly type: "online-answer"; readonly code: string }
  | { readonly type: "online-accept"; readonly code: string }
  | { readonly type: "online-end" };

export const EMPTY_STATS: GameStats = {
  backend: "unknown",
  fps: 0,
  drawCalls: 0,
  frameTimeMs: 0,
  resolutionShare: 1,
  timeOfDayHours: 0,
  date: dateAt(0),
  airTemperature: 0,
  floorTemperature: null,
  feltTemperature: 0,
  bodyWarmth: 100,
  isWet: false,
  snowDepth: 0,
  snowGrowth: 0,
  weight: 0,
  snowSinks: 0,
  riverIce: 0,
  seaIce: 0,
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
  speech: null,
  inventory: [],
  chosenSlot: 0,
  playerPose: null,
  saves: [],
  activeSave: 1,
  saveRefused: "",
  saveMessage: "",
  online: ALONE,
};
