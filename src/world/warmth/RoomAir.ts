import { clamp01, lerp, smoothStep } from "../blend";
import { AIR_HOLDS, openingSpeed, plumeFlow, sinkingFlow } from "./airFlows";
import type { RoomShape } from "./roomShape";

/**
 * Air is quick and the game's clock runs at 72 times real time: at full pace a
 * room would fill with cold in one second. At a sixth of it, it takes some
 * ten, and can be watched. What each fire and wall comes to in the end is the same.
 */
const AIR_PACE = 1 / 6;
/** Seconds of the clock in one pass of the sums: a long jump is walked through in these. */
const PASS = 24;
/** Seconds after which nothing in a room remembers how it began. */
const FORGOTTEN = 16 * 3600;

/** Degrees over the air outside that a well-fed fire keeps its house, and the coldest room it is fed fully in. */
const FIRE_KEEPS = 27;
const FED_FULLY_AT = 14;
/** How warm a room is when its fire is only kept in, and the share it burns at then. */
const BANKED_AT = 23;
const BANKED = 0.12;
/** The share of a fire's heat that goes up with the air: the rest shines on whatever faces it. */
const RISES = 0.5;
/** Cubic metres a second a burning chimney draws out of the room, and a cold one. */
const CHIMNEY_DRAWS = 0.05;
const COLD_CHIMNEY = 0.006;
/** The share of the room's air that leaks in and out through its cracks in an hour. */
const LEAKS = 0.35;
/** Watts between the air and a square metre of wall or floor, for each degree. */
const AIR_TO_WALL = 4;
/** Joules a degree the walls hold, for each watt a degree they lose: they cool in some two hours. */
const WALLS_HOLD = 8000;

/** Neither layer is ever thinner than this, in metres. */
const THINNEST = 0.12;
/** Metres over which one layer turns into the other. */
const BLENDS = 0.4;
/** Degrees apart under which the two are one, and how quickly the line between them then rises. */
const ALIKE = 0.4;
const PARTS = 0.002;

/** A hole in the wall, and how far it stands open. */
export type AirHole = {
  readonly width: number;
  readonly height: number;
  readonly sill: number;
  readonly openShare: number;
  /** Metres a second of wind that reaches it. */
  readonly wind: number;
};

/**
 * The air in one house, in two layers: the warm, which gathers under the
 * roof, and the cold, which lies on the floor.
 *
 * The fire sends air up, drawing in more on the way, and the warm layer grows
 * downwards. Air cooled by the walls sinks and feeds the cold one. An open
 * door lets warm air out at its top and cold in along the floor, so the line
 * between them climbs until only the rafters are warm. The chimney draws out
 * the room's own air, and what replaces it comes in cold through the cracks.
 *
 * Nothing here is saved: a room forgets how it began in a few hours, so a
 * game opened again starts with every room as its fire would have it (`settle`).
 */
export class RoomAir {
  /** Degrees in the cold layer, the warm one, and the walls. */
  low = 8;
  high = 8;
  walls = 8;
  /** Metres over the floor of the line between the layers. */
  level: number;
  /** Watts of the fire that shine, felt by whoever stands before it. */
  shines = 0;
  /** Watts of a fire that is fed fully. */
  private readonly fullFire: number;

  constructor(private readonly shape: RoomShape) {
    this.level = shape.height * 0.6;
    this.fullFire = FIRE_KEEPS * (shape.loses + CHIMNEY_DRAWS * AIR_HOLDS);
  }

  /** Degrees at this height over the floor. */
  at(height: number): number {
    const { low, high, level } = this;
    return lerp(low, high, smoothStep(level - BLENDS, level + BLENDS, height));
  }

  /** `seconds` of the game's clock pass: a step, or a whole night slept. */
  update(seconds: number, outside: number, fire: number, holes: readonly AirHole[]): void {
    let left = Math.min(seconds, FORGOTTEN);
    while (left > 0) {
      this.pass(Math.min(PASS, left), outside, fire, holes);
      left -= PASS;
    }
  }

  /** As it would be had nothing changed since long ago. */
  settle(outside: number, fire: number, holes: readonly AirHole[]): void {
    this.low = this.high = this.walls = outside + fire * 8;
    this.update(FORGOTTEN, outside, fire, holes);
  }

  private pass(seconds: number, outside: number, fire: number, holes: readonly AirHole[]): void {
    const { shape } = this;
    const air = seconds * AIR_PACE;
    const fed = lerp(1, BANKED, smoothStep(FED_FULLY_AT, BANKED_AT, this.at(1.2)));
    const watts = this.fullFire * fed * fire;
    this.shines = watts * (1 - RISES);

    if (watts > 1) this.rise(watts * RISES, air);
    const cooled = sinkingFlow(shape.round * (shape.height - this.level), this.high - this.walls);
    this.sink(cooled * air, (this.high + this.walls) / 2);
    this.sink(((LEAKS * shape.floor * shape.height) / 3600) * air, outside);
    // The chimney takes from the cold layer, where the fire is, and the cracks give it back cold.
    const drawn = lerp(COLD_CHIMNEY, CHIMNEY_DRAWS, fire);
    this.low = mixed(this.low, shape.floor * this.level, outside, drawn * air);
    for (const hole of holes) if (hole.openShare > 0) this.blowThrough(hole, outside, air);

    this.warmWalls(seconds, air, outside);
    this.part(air);
  }

  /** The fire's plume: cold air up into the warm layer, and the fire's heat with it. */
  private rise(watts: number, air: number): void {
    const flow = Math.max(0.03, plumeFlow(watts, this.level, this.low));
    const { floor, height } = this.shape;
    const moved = Math.min(flow * air, floor * Math.max(0, this.level - THINNEST));
    const above = floor * (height - this.level);
    // All of the heat goes up, however little cold air is left to go with it.
    const heat = (watts * air) / AIR_HOLDS;
    this.high = (this.high * above + this.low * moved + heat) / (above + moved);
    this.setLevel(this.level - moved / floor);
  }

  /** Warm air leaves the top layer, and as much comes down to the floor at `temperature`. */
  private sink(volume: number, temperature: number): void {
    this.low = mixed(this.low, this.shape.floor * this.level, temperature, volume);
    this.setLevel(this.level + volume / this.shape.floor);
  }

  /** In at the bottom and out at the top, or the other way about when it is warmer outside. */
  private blowThrough(hole: AirHole, outside: number, air: number): void {
    const { floor, height } = this.shape;
    const { sill, openShare } = hole;
    const half = hole.height / 2;
    const warmer = this.at(sill + half) - outside;
    // Each way it has half of the opening to itself.
    const area = (hole.width * hole.height * openShare) / 2;
    const volume = area * openingSpeed(hole.height, warmer, hole.wind) * air;
    if (warmer >= 0) {
      this.low = mixed(this.low, floor * this.level, outside, volume);
      // It leaves through the top half: from the warm layer, as far down as that hangs.
      const warm = clamp01((sill + hole.height - this.level) / half);
      this.setLevel(this.level + (volume * warm) / floor);
      return;
    }
    this.high = mixed(this.high, floor * (height - this.level), outside, volume);
    const cold = clamp01((this.level - sill) / half);
    this.setLevel(this.level - (volume * cold) / floor);
  }

  /** Both layers against the walls and the floor, and the walls against the weather. */
  private warmWalls(seconds: number, air: number, outside: number): void {
    const { floor, height, round, loses } = this.shape;
    const lowArea = floor + round * this.level;
    const highArea = floor + round * (height - this.level);
    const toWalls =
      AIR_TO_WALL * (lowArea * (this.low - this.walls) + highArea * (this.high - this.walls));
    const give = (temperature: number, area: number, volume: number): number =>
      this.walls +
      (temperature - this.walls) * Math.exp((-AIR_TO_WALL * area * air) / (AIR_HOLDS * volume));
    this.low = give(this.low, lowArea, floor * this.level);
    this.high = give(this.high, highArea, floor * (height - this.level));
    const gains = toWalls + this.shines - loses * (this.walls - outside);
    this.walls += (gains * seconds) / (loses * WALLS_HOLD);
  }

  /** Two layers as warm as each other are one, and any cold air over warm changes places with it. */
  private part(air: number): void {
    const { floor, height } = this.shape;
    if (this.high - this.low > ALIKE) return;
    if (this.high < this.low) {
      const below = floor * this.level;
      const whole = floor * height;
      this.low = this.high = (this.low * below + this.high * (whole - below)) / whole;
    }
    this.setLevel(lerp(this.level, height * 0.6, clamp01(PARTS * air)));
  }

  private setLevel(level: number): void {
    this.level = Math.min(this.shape.height - THINNEST, Math.max(THINNEST, level));
  }
}

/** The temperature of `volume` cubic metres once `added` more at another have been stirred in. */
function mixed(temperature: number, volume: number, other: number, added: number): number {
  return (temperature * volume + other * added) / (volume + added);
}
