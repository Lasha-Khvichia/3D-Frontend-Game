import { publishStats } from "./bridge";

/** Seconds of the game the words on the screen still have. */
let left = 0;

/** Seconds a line stays: long enough to read it slowly. */
const readingTime = (words: string): number => 1.6 + words.length * 0.065;

/** Shows what somebody says to the player, under their name. Answers how long it stays. */
export function say(who: string, words: string): number {
  left = readingTime(words);
  publishStats({ speech: { who, words } });
  return left;
}

/** Every step: takes the words away when they have been read. */
export function runSpeech(seconds: number): void {
  if (left <= 0) return;
  left -= seconds;
  if (left <= 0) publishStats({ speech: null });
}
