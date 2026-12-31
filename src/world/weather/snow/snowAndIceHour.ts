import { kindAt, type WeatherMoment } from "../sampleWeather";
import { KIND_LOOKS, type WeatherKind } from "../weatherKinds";
import { weatherTemperature } from "../weatherTemperature";
import { chillSea, iceAfterHour, openSea, type SeaCold } from "./ice/iceHour";

/** Heights it is worked out at: every 20 m from the sea to 300 m. */
export const SNOW_BANDS = 16;
export const BAND_METRES = 20;
/**
 * Metres an hour of the heaviest snowfall lays down, fresh and loose: 2.6 cm,
 * as heavy snow does. An ordinary snowfall is half of it. A game hour is 50
 * real seconds, so that is a quarter of a millimetre every second one plays:
 * 1.8 m in a week of it, 4.9 m in a month, and nothing stops it but the thaw.
 */
const FALL_PER_HOUR = 0.026;
/** What fresh snow comes to once it has settled: a seventh of the depth, and all of the water. */
const SETTLED_SHARE = 0.135;
/** Kilograms a cubic metre of each weighs. */
export const FRESH_WEIGHS = 50;
export const SETTLED_WEIGHS = FRESH_WEIGHS / SETTLED_SHARE;
/** Hours in which the pack comes most of the way to the air's temperature. It is never warmer than melting. */
const CHILLS_IN = 5;
/** Hours fresh snow takes to settle, and far longer while more is falling on it. */
const SETTLES_IN = 96;
const SETTLES_UNDER_SNOWFALL = 480;
/** Those are at this many degrees. This much colder, dry snow takes twice as long; wet snow sinks sooner. */
const SETTLES_AT = -4;
const TWICE_AS_LONG = 7;
/** Metres an hour it sinks by at the most: snow over a house goes down over weeks, not in a day. */
const SINKS_AT_MOST = 0.02;
/** While it snows, no more than this share of what falls: however deep it lies, it goes on growing. */
const MOST_SETTLING = 0.5;
/** Metres of settled snow. Tuned against Kyiv: it lies about 95 days a year, 18 cm at its deepest. */
const MELT_PER_DEGREE_DAY = 0.009;
/** Rain eats snow faster than warm air alone does. */
const RAIN_MELT_PER_DAY = 0.12;
/** Snow rather than rain below this, as everywhere else in the weather. */
const FREEZING = 0.5;

/** What the winter has laid down: metres of snow and of river ice at every height, and the sea's cold. */
export type Laid = {
  /** Snow still loose, as it fell. */
  readonly fresh: number[];
  /** Snow that has settled into the thin, dense layer that lasts. */
  readonly settled: number[];
  /** Degrees of the snow, 0 while it melts. */
  readonly chill: number[];
  readonly ice: number[];
  readonly sea: SeaCold;
};

const bands = (): number[] => new Array<number>(SNOW_BANDS).fill(0);
/** Bare ground and open water, with the sea this warm. */
export const nothingLaid = (seaWarmth: number): Laid => ({
  fresh: bands(),
  settled: bands(),
  chill: bands(),
  ice: bands(),
  sea: openSea(seaWarmth),
});

export function copyLaid(from: Laid, to: Laid): void {
  for (let band = 0; band < SNOW_BANDS; band += 1) {
    to.fresh[band] = from.fresh[band]!;
    to.settled[band] = from.settled[band]!;
    to.chill[band] = from.chill[band]!;
    to.ice[band] = from.ice[band]!;
  }
  for (let at = 0; at < from.sea.ice.length; at += 1) {
    to.sea.ice[at] = from.sea.ice[at]!;
    to.sea.water[at] = from.sea.water[at]!;
  }
}

/** Metres of snow standing in one band. */
export const depthIn = (laid: Laid, band: number): number =>
  laid.fresh[band]! + laid.settled[band]!;

/**
 * One hour of winter at every height at once: snow falling, settling or
 * melting, and ice growing or thawing on the rivers and the sea.
 *
 * Snow falls loose and deep and settles over days into a seventh of its
 * depth. Melting takes the loose snow first, by its weight: the settled layer
 * alone behaves as the whole depth did before there was loose snow, so how
 * long snow lies has not changed. There is no most: in every hour that snow
 * falls the ground's cover grows, a month of it or a whole winter.
 */
export function passHour(
  laid: Laid,
  hours: number,
  held: WeatherKind | null,
  moment: WeatherMoment,
): void {
  const { fresh, settled, chill, ice, sea } = laid;
  const look = KIND_LOOKS[held ?? kindAt(hours, moment).kind];
  for (let band = 0; band < SNOW_BANDS; band += 1) {
    const altitude = band * BAND_METRES;
    const temperature = weatherTemperature(hours, altitude, look.cover, look.precipitation);
    const rain = temperature < FREEZING ? 0 : look.precipitation;
    let loose = fresh[band]!;
    let firm = settled[band]!;
    const snowing = temperature < FREEZING && look.precipitation > 0;
    const fallen = snowing ? look.precipitation * FALL_PER_HOUR : 0;
    loose += fallen;
    const dry = 2 ** ((SETTLES_AT - temperature) / TWICE_AS_LONG);
    const settling = snowing
      ? Math.min(loose / (SETTLES_UNDER_SNOWFALL * dry), fallen * MOST_SETTLING)
      : Math.min(loose / (SETTLES_IN * dry), SINKS_AT_MOST);
    loose -= settling;
    firm += settling * SETTLED_SHARE;
    if (temperature >= FREEZING) {
      const melt =
        (MELT_PER_DEGREE_DAY * temperature + RAIN_MELT_PER_DAY * look.precipitation) / 24;
      const looseGone = Math.min(loose, melt / SETTLED_SHARE);
      loose -= looseGone;
      firm -= melt - looseGone * SETTLED_SHARE;
    }
    settled[band] = Math.max(0, firm);
    fresh[band] = Math.max(0, loose);
    const cold = Math.min(0, temperature);
    chill[band] = cold + (chill[band]! - cold) * Math.exp(-1 / CHILLS_IN);
    ice[band] = iceAfterHour(ice[band]!, temperature, rain);
    if (band === 0) chillSea(sea, temperature, rain);
  }
}
