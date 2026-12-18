import { useRef } from "react";
import { sendCommand } from "./bridge";

/**
 * Picks a save file from the player's computer and hands its text to the
 * game, which checks it and puts it in this empty slot or says why not.
 */
export function ImportSaveButton({ slot }: { slot: number }) {
  const input = useRef<HTMLInputElement>(null);
  const read = async (file: File | undefined) => {
    if (!file) return;
    sendCommand({ type: "import-save", slot, text: await file.text() });
  };
  return (
    <>
      <button type="button" className="menu__button" onClick={() => input.current?.click()}>
        Import file
      </button>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => {
          void read(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </>
  );
}
