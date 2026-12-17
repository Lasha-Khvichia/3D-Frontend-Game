import {
  SETTINGS_LIMITS,
  type CloudQuality,
  type GroundQuality,
  type ModelQuality,
  type QualityPreset,
  type ShadowQuality,
} from "../settings/gameSettings";
import { applyQualityPreset, updateSettings } from "../settings/settingsStore";
import { useGameSettings } from "./useGameSettings";
import { SliderRow } from "./SliderRow";
import { ToggleRow } from "./ToggleRow";
import { ChoiceRow } from "./ChoiceRow";

const MODEL_LEVELS: readonly { value: ModelQuality; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];
const PRESETS: readonly { value: QualityPreset; label: string }[] = [
  ...MODEL_LEVELS,
  { value: "custom", label: "Custom" },
];

/** Off, low and high for clouds and the ground; shadows add Far, which reaches 150 m. */
const LEVELS: readonly { value: CloudQuality & GroundQuality; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "low", label: "Low" },
  { value: "high", label: "High" },
];
const SHADOW_LEVELS: readonly { value: ShadowQuality; label: string }[] = [
  ...LEVELS,
  { value: "far", label: "Far" },
];

export function GraphicsSettings() {
  const settings = useGameSettings();

  return (
    <>
      <ChoiceRow
        label="Quality"
        value={settings.qualityPreset}
        choices={PRESETS}
        onChange={applyQualityPreset}
      />
      <SliderRow
        label="Render resolution"
        value={settings.renderScale}
        {...SETTINGS_LIMITS.renderScale}
        format={(value) => `${Math.round(value * 100)}%`}
        onChange={(renderScale) => updateSettings({ renderScale })}
      />
      <ToggleRow
        label="Auto resolution"
        value={settings.autoResolution}
        onChange={(autoResolution) => updateSettings({ autoResolution })}
      />
      <ToggleRow
        label="Sun rays and glare"
        value={settings.sunEffects}
        onChange={(sunEffects) => updateSettings({ sunEffects })}
      />
      <ChoiceRow
        label="Shadows"
        value={settings.shadowQuality}
        choices={SHADOW_LEVELS}
        onChange={(shadowQuality) => updateSettings({ shadowQuality })}
      />
      <ChoiceRow
        label="Clouds"
        value={settings.clouds}
        choices={LEVELS}
        onChange={(clouds) => updateSettings({ clouds })}
      />
      <ChoiceRow
        label="Ground detail"
        value={settings.groundDetail}
        choices={LEVELS}
        onChange={(groundDetail) => updateSettings({ groundDetail })}
      />
      <ChoiceRow
        label="Model detail"
        value={settings.modelDetail}
        choices={MODEL_LEVELS}
        onChange={(modelDetail) => updateSettings({ modelDetail })}
      />
    </>
  );
}
