import {
  DEFAULT_SETTINGS,
  GRAPHICS_KEYS,
  QUALITY_PRESETS,
  type GameSettings,
  type QualityPreset,
} from "./gameSettings";

// Bumped when a default changes in a way a saved file should not override.
const STORAGE_KEY = "game.settings.v3";

let settings: GameSettings = loadSaved();
const listeners = new Set<() => void>();

export function readSettings(): GameSettings {
  return settings;
}

export function subscribeToSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Changing a graphics value by hand drops the preset to "custom". */
export function updateSettings(patch: Partial<GameSettings>): void {
  const touchedGraphics = GRAPHICS_KEYS.some((key) => key in patch);
  settings = {
    ...settings,
    ...patch,
    ...(touchedGraphics && !("qualityPreset" in patch) ? { qualityPreset: "custom" } : {}),
  };
  save();
  for (const listener of listeners) listener();
}

export function applyQualityPreset(preset: QualityPreset): void {
  if (preset === "custom") return;
  updateSettings({ ...QUALITY_PRESETS[preset], qualityPreset: preset });
}

export function resetSettings(): void {
  updateSettings({ ...DEFAULT_SETTINGS });
}

function save(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private windows and blocked storage are fine; the settings just do not
    // survive a reload.
  }
}

/**
 * Merged onto the defaults, so a saved file from an older build still loads.
 * A graphics value newer than the file is taken from the file's preset, not
 * from the defaults: a player on Low must not wake up with a High setting.
 */
function loadSaved(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const saved = JSON.parse(raw) as Partial<GameSettings>;
    const preset = saved.qualityPreset ?? DEFAULT_SETTINGS.qualityPreset;
    const fromPreset = preset === "custom" ? {} : QUALITY_PRESETS[preset];
    return { ...DEFAULT_SETTINGS, ...fromPreset, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
