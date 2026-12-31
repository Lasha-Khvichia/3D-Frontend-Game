import { useRef, useState } from "react";

/** A code to send to the friend: copied by a button, or by hand where a page may not copy. */
export function CodeToGive({ label, code }: { label: string; code: string }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [said, setSaid] = useState("Copy");
  const copy = async (): Promise<void> => {
    field.current?.select();
    try {
      await navigator.clipboard.writeText(code);
      setSaid("Copied");
    } catch {
      // Not a secure page, or refused: the code is selected, so the keys will do it.
      setSaid("Press Ctrl+C");
    }
  };
  return (
    <div className="online__field">
      <span className="setting__label">{label}</span>
      <textarea
        ref={field}
        readOnly
        rows={3}
        aria-label={label}
        value={code}
        onFocus={(event) => event.target.select()}
      />
      <button type="button" className="menu__button" onClick={() => void copy()}>
        {said}
      </button>
    </div>
  );
}
