import { sendCommand } from "./bridge";

/** Gives up an invitation, or ends the visit. */
export function EndOnline({ words }: { words: string }) {
  return (
    <button
      type="button"
      className="menu__button online__button"
      onClick={() => sendCommand({ type: "online-end" })}
    >
      {words}
    </button>
  );
}
