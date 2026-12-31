import { LONGEST_NAME } from "../online/cleanName";
import { updateSettings } from "../settings/settingsStore";
import { sendCommand } from "./bridge";
import { CodeToPaste } from "./CodeToPaste";
import { useGameSettings } from "./useGameSettings";

/** Before a visit: your name, and the two ways to begin one. */
export function StartOnline() {
  const { playerName } = useGameSettings();
  return (
    <>
      <label className="online__field">
        <span className="setting__label">Your name</span>
        <input
          value={playerName}
          maxLength={LONGEST_NAME}
          placeholder="Friend"
          onChange={(event) => updateSettings({ playerName: event.target.value })}
        />
      </label>
      <button
        type="button"
        className="menu__button is-primary online__button"
        onClick={() => sendCommand({ type: "online-invite" })}
      >
        Invite a friend to my world
      </button>
      <CodeToPaste
        label="Or paste an invitation to visit your friend"
        button="Join"
        onCode={(code) => sendCommand({ type: "online-answer", code })}
      />
    </>
  );
}
