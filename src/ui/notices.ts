import { publishNotice } from "./bridge";

/** Seconds of the game the notice on the screen still has. */
let left = 0;

/** Shows a large message for so many seconds of the game. A new one takes the place of the old. */
export function showNotice(words: string, seconds: number): void {
  publishNotice(words);
  left = seconds;
}

/** Every step: takes the message off the screen when its time is up. */
export function runNotices(seconds: number): void {
  if (left <= 0) return;
  left -= seconds;
  if (left <= 0) publishNotice("");
}
