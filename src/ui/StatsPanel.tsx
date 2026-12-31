import { useGameStats } from "./useGameStats";
import {
  formatAir,
  formatClock,
  formatDate,
  formatForecast,
  formatSeason,
  formatTemperature,
} from "./formatCalendar";
import { formatIce, formatSnow, formatWeight } from "./formatWinter";
import { SeasonDot } from "./SeasonDot";

export function StatsPanel() {
  const stats = useGameStats();

  return (
    <dl className="overlay__stats">
      <dt>Season</dt>
      <dd>
        <SeasonDot season={stats.date.season} />
        {formatSeason(stats.date.season)}
      </dd>
      <dt>Date</dt>
      <dd>{formatDate(stats.date)}</dd>
      <dt>Time</dt>
      <dd>{formatClock(stats.timeOfDayHours)}</dd>
      <dt>Weather</dt>
      <dd>{stats.weather}</dd>
      <dt>Air</dt>
      <dd>{formatAir(stats.airTemperature, stats.floorTemperature)}</dd>
      <dt>Feels like</dt>
      <dd>{formatTemperature(stats.feltTemperature)}</dd>
      {(stats.snowDepth > 0 || stats.snowGrowth > 0) && (
        <>
          <dt>Snow</dt>
          <dd>{formatSnow(stats.snowDepth, stats.snowGrowth)}</dd>
          <dt>Weight</dt>
          <dd>{formatWeight(stats.weight, stats.snowSinks)}</dd>
        </>
      )}
      {stats.riverIce + stats.seaIce > 0 && (
        <>
          <dt>Ice</dt>
          <dd>{formatIce(stats.riverIce, stats.seaIce)}</dd>
        </>
      )}
      <dt>Tomorrow</dt>
      <dd>{stats.forecast ? formatForecast(stats.forecast) : "—"}</dd>
      <dt>Backend</dt>
      <dd>{stats.backend}</dd>
      <dt>FPS</dt>
      <dd>{stats.fps}</dd>
      <dt>Draw calls</dt>
      <dd>{stats.drawCalls}</dd>
      <dt>Frame</dt>
      <dd>{stats.frameTimeMs} ms</dd>
      <dt>Resolution</dt>
      <dd>{Math.round(stats.resolutionShare * 100)}%</dd>
    </dl>
  );
}
