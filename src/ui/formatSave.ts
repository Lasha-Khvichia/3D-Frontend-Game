import { dateAt } from "../world/calendar/calendar";
import { formatClock, formatDate } from "./formatCalendar";

/** 3,900 seconds becomes "1 h 05 min"; under an hour, "12 min". */
export function formatPlayTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return `${minutes} min`;
  return `${hours} h ${String(minutes % 60).padStart(2, "0")} min`;
}

/** The game's own date and hour: "14 March, Year 1, 10:30". */
export function formatGameMoment(totalHours: number): string {
  return `${formatDate(dateAt(totalHours))}, ${formatClock(totalHours % 24)}`;
}

/** When it was saved, in the player's own time: "today 14:05" or "12 Dec 14:05". */
export function formatSavedAt(savedAt: number): string {
  const saved = new Date(savedAt);
  const time = saved.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  if (saved.toDateString() === new Date().toDateString()) return `today ${time}`;
  const day = saved.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return `${day} ${time}`;
}
