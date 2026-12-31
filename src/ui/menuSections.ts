import type { ComponentType } from "react";
import { ControlsSettings } from "./ControlsSettings";
import { GameplaySettings } from "./GameplaySettings";
import { GraphicsSettings } from "./GraphicsSettings";
import { OnlineSettings } from "./OnlineSettings";
import { PerformanceSettings } from "./PerformanceSettings";
import { SavesSettings } from "./SavesSettings";
import { SoundSettings } from "./SoundSettings";
import { WorldSettings } from "./WorldSettings";

/** The names on the pause menu, in the order they are read. */
export const MENU_SECTIONS: readonly { name: string; Rows: ComponentType }[] = [
  { name: "Controls", Rows: ControlsSettings },
  { name: "Gameplay", Rows: GameplaySettings },
  { name: "Graphics", Rows: GraphicsSettings },
  { name: "Performance", Rows: PerformanceSettings },
  { name: "World", Rows: WorldSettings },
  { name: "Sound", Rows: SoundSettings },
  { name: "Saves", Rows: SavesSettings },
  { name: "Online", Rows: OnlineSettings },
];
