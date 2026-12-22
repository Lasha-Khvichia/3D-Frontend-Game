import { SETTINGS_LIMITS } from "../settings/gameSettings";
import { updateSettings } from "../settings/settingsStore";
import { useGameSettings } from "./useGameSettings";
import { SliderRow } from "./SliderRow";
import { VOLUME_ROWS } from "./volumeRows";

const asPercent = (value: number): string => (value === 0 ? "Off" : `${Math.round(value * 100)}%`);

/** Every sound in the game runs through the main volume and one of the others. */
export function SoundSettings() {
  const settings = useGameSettings();

  return (
    <>
      {VOLUME_ROWS.map(({ key, label }) => (
        <SliderRow
          key={key}
          label={label}
          value={settings[key]}
          {...SETTINGS_LIMITS.volume}
          format={asPercent}
          onChange={(value) => updateSettings({ [key]: value })}
        />
      ))}
    </>
  );
}
