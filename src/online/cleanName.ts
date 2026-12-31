/** The longest name shown over a head. */
export const LONGEST_NAME = 20;

/** A name as it may be shown: no control characters, not too long, and never empty. */
export function cleanName(name: string): string {
  const plain = name.replace(/\p{C}/gu, "").trim();
  return [...plain].slice(0, LONGEST_NAME).join("") || "Friend";
}
