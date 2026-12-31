import { lerp, smoothStep } from "../../../blend";
import { FRESH_WEIGHS, SETTLED_WEIGHS } from "../snowAndIceHour";

/** What lies on one spot: metres of loose snow over metres of firm snow, and the degrees of the pack. */
export type Snowpack = { loose: number; firm: number; chill: number };

const GRAVITY = 9.81;
/** Square metres under one boot: at every step it carries the whole body. */
const BOOT = 0.02;
/** Kilograms a cubic metre that snow is pressed to before it carries a load standing on the ground through it. */
const PRESSED_TO = 500;
/**
 * Metres anybody sinks at most, and how much further each kilo goes: to the
 * knees with nothing, to the thighs with a load. Deeper down the snow is
 * pressed by what lies on it and by every boot before, and it carries.
 */
const KNEES = 0.22;
const EACH_KILO = 0.0018;
/** Kilopascals firm snow bears while it thaws, and once it is frozen through at so many degrees. */
const BEARS_WET = 26;
const BEARS_FROZEN = 130;
const FROZEN_AT = -5;
/** Shares of what it bears at which a crust begins to give, and at which a boot goes through it. */
const CRACKS = 0.8;
const BREAKS = 1.3;
/** Metres a boot marks a crust that holds, and the most it goes down through one that does not. */
const MARKS = 0.025;
const THROUGH = 0.5;

/** Kilopascals under the boot of somebody who weighs this much, with all they carry. */
export const pressureOf = (kilos: number): number => (kilos * GRAVITY) / BOOT / 1000;

/** Kilopascals the firm snow bears at so many degrees: a thaw lets go, a frost binds it. */
const bears = (chill: number): number =>
  lerp(BEARS_WET, BEARS_FROZEN, smoothStep(0, FROZEN_AT, chill));

/**
 * Metres somebody of this weight sinks into the snow.
 *
 * Loose snow carries nobody: it is pressed down until it is dense enough,
 * which for fresh snow means nearly to the ground (Young and Fukue's rule:
 * depth × (1 − density / 500)). Where there is more of it than that, the snow
 * itself is what they walk on, knee-deep, and deeper the heavier they are.
 * Firm snow under it is a crust: frozen it carries, thawing it breaks, and
 * which of the two is a matter of weight.
 */
export function sinksInto({ loose, firm, chill }: Readonly<Snowpack>, kilos: number): number {
  const caught = KNEES + EACH_KILO * kilos;
  const through = loose * (1 - FRESH_WEIGHS / PRESSED_TO);
  if (through >= caught) return caught;
  const load = pressureOf(kilos) / bears(chill);
  const marked = Math.min(firm, MARKS * load);
  const broken = Math.min(THROUGH, firm * (1 - SETTLED_WEIGHS / PRESSED_TO) * 2);
  const gives = lerp(marked, Math.max(marked, broken), smoothStep(CRACKS, BREAKS, load));
  return Math.min(caught, through + gives);
}
