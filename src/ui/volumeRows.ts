import type { VolumeKey } from "../settings/gameSettings";

/** The main volume, then one for each group of sounds under it. */
export const VOLUME_ROWS: readonly { readonly key: VolumeKey; readonly label: string }[] = [
  { key: "soundVolume", label: "Main volume" },
  { key: "weatherVolume", label: "Weather" },
  { key: "footstepVolume", label: "Footsteps" },
  { key: "waterVolume", label: "Sea and water" },
  { key: "animalVolume", label: "Animals" },
  { key: "houseVolume", label: "Doors and fire" },
  { key: "toolVolume", label: "Tools and sword" },
  { key: "menuVolume", label: "Menu clicks" },
];
