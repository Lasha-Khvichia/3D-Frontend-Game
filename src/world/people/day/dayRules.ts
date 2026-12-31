/** What a person can be busy with. */
export type Task = "sleep" | "tendFire" | "chop" | "eat" | "visit" | "bench" | "fireside";

/** What the hour looks like to somebody deciding what to do with it. */
export type Hour = {
  /** Hour of the day, 0 to 24. */
  readonly hour: number;
  readonly sunrise: number;
  readonly sunset: number;
  /** How hard it rains or snows, 0 to 1. */
  readonly falling: number;
  readonly thunder: boolean;
  /** Metres a second, and degrees Celsius. */
  readonly wind: number;
  readonly temperature: number;
  /** Metres of snow in the yard. */
  readonly snow: number;
  /** When this household goes to bed. */
  readonly bedtime: number;
};

/** How hard it must rain to send him in, and how little it must rain to let him out again. */
const DRIVES_IN = 0.3;
const LETS_OUT = 0.08;
/** Snow this deep buries the chopping block. */
const TOO_DEEP = 0.3;
const TOO_COLD = -15;
const TOO_WINDY = 17;

/** He is up before the sun in winter and with it in summer, as anybody was who paid for candles. */
function risesAt(sunrise: number): number {
  return Math.min(7.25, Math.max(4.75, sunrise - 0.5));
}

type Rule = readonly [when: (hour: Hour, outside: boolean) => boolean, then: Task];

const isFoul = ({ falling, thunder, snow, temperature, wind }: Hour, outside: boolean): boolean =>
  thunder ||
  falling > (outside ? DRIVES_IN : LETS_OUT) ||
  snow > TOO_DEEP ||
  temperature < TOO_COLD ||
  wind > TOO_WINDY;

/**
 * A woodcutter's day, first rule that fits (the design plan's own order: the
 * weather comes before the job).
 */
const WOODCUTTER: readonly Rule[] = [
  [({ hour, bedtime, sunrise }) => hour >= bedtime || hour < risesAt(sunrise), "sleep"],
  [({ hour, sunrise }) => hour < risesAt(sunrise) + 0.7, "tendFire"],
  [(hour, outside) => isFoul(hour, outside), "fireside"],
  [({ hour }) => hour >= 11 && hour < 12, "eat"],
  // The street is long: it is most of an hour there, and as much back.
  [({ hour }) => hour >= 14 && hour < 15.3, "visit"],
  [({ hour, sunrise, sunset }) => hour >= sunrise - 0.1 && hour < Math.min(17, sunset), "chop"],
  [({ hour }) => hour >= 17 && hour < 18, "eat"],
  [
    ({ hour, sunset, temperature, wind }) =>
      hour >= 18 && hour < Math.min(21.5, sunset + 0.5) && temperature > 8 && wind < 9,
    "bench",
  ],
];

/**
 * What he does now. Nothing about it is stored: the same hour under the same sky
 * always gives the same answer, so the clock can jump and he is where he should
 * be. `outside` only keeps a shower that comes and goes from sending him in and
 * out: it takes more rain to drive him in than to keep him there.
 */
export function taskAt(hour: Hour, outside: boolean): Task {
  return WOODCUTTER.find(([when]) => when(hour, outside))?.[1] ?? "fireside";
}
