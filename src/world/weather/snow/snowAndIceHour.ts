import { kindAt, type WeatherMoment } from "../sampleWeather";
import { KIND_LOOKS, type WeatherKind } from "../weatherKinds";
import { weatherTemperature } from "../weatherTemperature";

/** Heights it is worked out at: every 20 m from the sea to 300 m. */
export const SNOW_BANDS = 16;
export const BAND_METRES = 20;
/**
 * Metres an hour of the heaviest snowfall lays down, fresh and loose: 2.6 cm,
 * as heavy snow does. An ordinary snowfall is half of it, so a week of one
 * stands over the player's head.
 */
const FALL_PER_HOUR = 0.026;
/** What fresh snow comes to once it has settled: a seventh of the depth, and all of the water. */
const SETTLED_SHARE = 0.135;
/** Hours fresh snow takes to settle, and far longer while more is falling on it. */
const SETTLES_IN = 96;
const SETTLES_UNDER_SNOWFALL = 480;
/** Metres of settled snow. Tuned against Kyiv: it lies about 95 days a year, 18 cm at its deepest. */
const MELT_PER_DEGREE_DAY = 0.009;
/** Rain eats snow faster than warm air alone does. */
const RAIN_MELT_PER_DAY = 0.12;
/** The most of each: together they stand at the eaves of a house, and never over its door for good. */
const DEEPEST_SETTLED = 0.8;
export const DEEPEST_SNOW = 2.6;
/** Snow rather than rain below this, as everywhere else in the weather. */
const FREEZING = 0.5;
/**
 * River ice grows with the square root of the frost it has had — Stefan's
 * law, the standard rule for ice — slower than on still water because the
 * river keeps moving. Metres per square root of a degree-day below zero.
 */
const ICE_GROWTH = 0.018;
/** A thaw takes ice away far faster than frost lays it down. */
const THAW_PER_DEGREE_DAY = 12;

/** What the winter has laid down at every height: metres of snow, and degree-days of frost. */
export type Laid = {
  /** Snow still loose, as it fell. */
  readonly fresh: number[];
  /** Snow that has settled into the thin, dense layer that lasts. */
  readonly settled: number[];
  /** Degree-days below zero, which `iceThickness` turns into centimetres of ice. */
  readonly frost: number[];
};

const bands = (): number[] => new Array<number>(SNOW_BANDS).fill(0);
export const nothingLaid = (): Laid => ({ fresh: bands(), settled: bands(), frost: bands() });

export function copyLaid(from: Laid, to: Laid): void {
  for (let band = 0; band < SNOW_BANDS; band += 1) {
    to.fresh[band] = from.fresh[band]!;
    to.settled[band] = from.settled[band]!;
    to.frost[band] = from.frost[band]!;
  }
}

/** Metres of snow standing in one band. */
export const depthIn = (laid: Laid, band: number): number =>
  laid.fresh[band]! + laid.settled[band]!;

/**
 * One hour of winter at every height at once: snow falling, settling or
 * melting, and frost building up or thawing away.
 *
 * Snow falls loose and deep and settles over days into a seventh of its
 * depth. Melting takes the loose snow first, by its weight: the settled layer
 * alone behaves as the whole depth did before there was loose snow, so how
 * long snow lies has not changed.
 */
export function passHour(
  laid: Laid,
  hours: number,
  held: WeatherKind | null,
  moment: WeatherMoment,
): void {
  const { fresh, settled, frost } = laid;
  const look = KIND_LOOKS[held ?? kindAt(hours, moment).kind];
  for (let band = 0; band < SNOW_BANDS; band += 1) {
    const altitude = band * BAND_METRES;
    const temperature = weatherTemperature(hours, altitude, look.cover, look.precipitation);
    let loose = fresh[band]!;
    let firm = settled[band]!;
    const snowing = temperature < FREEZING && look.precipitation > 0;
    if (snowing) loose += look.precipitation * FALL_PER_HOUR;
    const settling = loose / (snowing ? SETTLES_UNDER_SNOWFALL : SETTLES_IN);
    loose -= settling;
    firm += settling * SETTLED_SHARE;
    if (temperature >= FREEZING) {
      const melt =
        (MELT_PER_DEGREE_DAY * temperature + RAIN_MELT_PER_DAY * look.precipitation) / 24;
      const looseGone = Math.min(loose, melt / SETTLED_SHARE);
      loose -= looseGone;
      firm -= melt - looseGone * SETTLED_SHARE;
    }
    settled[band] = Math.min(DEEPEST_SETTLED, Math.max(0, firm));
    fresh[band] = Math.min(DEEPEST_SNOW - settled[band]!, Math.max(0, loose));
    const frosted = temperature < 0 ? -temperature / 24 : (-temperature * THAW_PER_DEGREE_DAY) / 24;
    frost[band] = Math.max(0, frost[band]! + frosted);
  }
}

/** Metres of ice that much frost has laid on a river. */
export function iceThickness(frost: number): number {
  return ICE_GROWTH * Math.sqrt(frost);
}
