import { publishStats } from "../../ui/bridge";
import type { HeldSpell } from "../../world/weather/HeldWeather";
import { WEATHER_KINDS } from "../../world/weather/weatherKinds";
import { defineSection } from "../saveSection";
import { isFiniteNumber, isPlainObject } from "../shapeChecks";

/** `from` is null where an older save did not say since when: from the hour it is opened, then. */
type SavedSpell = Omit<HeldSpell, "from"> & { readonly from: number | null };
type WeatherData = { readonly spells: readonly SavedSpell[] };

const isSpell = (spell: unknown): spell is SavedSpell =>
  isPlainObject(spell) &&
  WEATHER_KINDS.some((kind) => kind === spell.kind) &&
  (spell.from === null || isFiniteNumber(spell.from)) &&
  (spell.until === null || isFiniteNumber(spell.until));

/**
 * Every weather the menu has held, and when. Only that: the weather itself is
 * a function of the date and comes back with the clock, but the snow that a
 * held week left lying is replayed from these.
 */
export const weatherSection = defineSection<WeatherData>({
  key: "weather",
  version: 2,
  upgrades: {
    // Version 1 kept only the weather held at that moment, or "auto".
    1: (old) => {
      const held = isPlainObject(old) ? old.held : null;
      return { spells: held === "auto" ? [] : [{ kind: held, from: null, until: null }] };
    },
  },
  fits: (data: unknown): data is WeatherData =>
    isPlainObject(data) && Array.isArray(data.spells) && data.spells.every(isSpell),
  collect: (world) => ({ spells: world.weather.heldSpells }),
  restore: (world, data) => {
    const now = world.dayNight.totalHours;
    world.weather.restoreHeld(data.spells.map((spell) => ({ ...spell, from: spell.from ?? now })));
    publishStats({ weatherHeld: world.weather.held ?? "auto" });
  },
});
