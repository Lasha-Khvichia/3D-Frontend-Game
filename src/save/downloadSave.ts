/**
 * Hands a stored save to the player as a file, exactly as it is stored —
 * checked or not, so even a save this build cannot read can be kept.
 */
export function downloadSave(stored: unknown, slot: number): void {
  const text = JSON.stringify(stored, null, 2);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const day = new Date().toISOString().slice(0, 10);
  link.download = `game-save-slot-${slot}-${day}.json`;
  link.click();
  // The click has started the download; the address is not needed after it.
  window.setTimeout(() => URL.revokeObjectURL(link.href), 0);
}
