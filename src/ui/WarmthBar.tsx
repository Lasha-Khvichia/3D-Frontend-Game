import { useGameStats } from "./useGameStats";
import { useBagOpen } from "./bagOpen";
import { formatTemperature } from "./formatCalendar";

/** Warmth, in the hundred, under which the strip is shown at all. */
const SHOWN_UNDER = 70;

/**
 * How much warmth is left in the player, as a thin strip over their health,
 * with what it feels like beside it. Only while there is something to say: in
 * the cold, or in wet clothes. Being warm needs no strip.
 */
export function WarmthBar() {
  const { bodyWarmth, feltTemperature, isWet, paused, firstPerson } = useGameStats();
  const bagOpen = useBagOpen();
  if (!firstPerson || (paused && !bagOpen)) return null;
  if (bodyWarmth >= SHOWN_UNDER && !isWet) return null;

  const feels = `Feels like ${formatTemperature(feltTemperature)}`;
  return (
    <div className="warmth" title={`Warmth ${bodyWarmth}`}>
      <p className="warmth__feels">{isWet ? `${feels}, wet clothes` : feels}</p>
      <div className="warmth__strip">
        <div className="warmth__left" style={{ width: `${bodyWarmth}%` }} />
      </div>
    </div>
  );
}
