import { useState } from "react";

type CodeToPasteProps = {
  label: string;
  button: string;
  onCode: (code: string) => void;
};

/** A place for the code the friend sent. */
export function CodeToPaste({ label, button, onCode }: CodeToPasteProps) {
  const [code, setCode] = useState("");
  return (
    <div className="online__field">
      <span className="setting__label">{label}</span>
      <textarea
        rows={3}
        aria-label={label}
        value={code}
        spellCheck={false}
        onChange={(event) => setCode(event.target.value)}
      />
      <button
        type="button"
        className="menu__button"
        disabled={!code.trim()}
        onClick={() => onCode(code)}
      >
        {button}
      </button>
    </div>
  );
}
