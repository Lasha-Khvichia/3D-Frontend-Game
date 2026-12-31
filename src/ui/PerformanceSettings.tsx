import type { FpsSaver } from "../settings/gameSettings";
import { updateSettings } from "../settings/settingsStore";
import { ChoiceRow } from "./ChoiceRow";
import { MINI_MAP_STYLES, SAME_PICTURE, SMALL_CHANGES, type SaverRow } from "./fpsSaverRows";
import { ToggleRow } from "./ToggleRow";
import { useGameSettings } from "./useGameSettings";

/** What makes the game faster, each on or off by itself. Graphics is a section of its own. */
export function PerformanceSettings() {
  const { miniMapStyle } = useGameSettings();

  return (
    <>
      <p className="menu__hint">The picture stays the same:</p>
      <Savers rows={SAME_PICTURE} />
      <p className="menu__hint">These change the picture a little:</p>
      <div>
        <ChoiceRow
          label="Mini-map"
          value={miniMapStyle}
          choices={MINI_MAP_STYLES}
          onChange={(style) => updateSettings({ miniMapStyle: style })}
        />
        <p className="setting__about">2D is a small piece of the big map (M). It is faster.</p>
      </div>
      <Savers rows={SMALL_CHANGES} />
    </>
  );
}

function Savers({ rows }: { rows: readonly SaverRow[] }) {
  const settings = useGameSettings();
  const turn = (key: FpsSaver, on: boolean) => updateSettings({ [key]: on });

  return (
    <div>
      {rows.map(({ key, label, about }) => (
        <div key={key}>
          <ToggleRow label={label} value={settings[key]} onChange={(on) => turn(key, on)} />
          <p className="setting__about">{about}</p>
        </div>
      ))}
    </div>
  );
}
