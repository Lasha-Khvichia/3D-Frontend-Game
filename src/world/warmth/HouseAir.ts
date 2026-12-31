import { insideFootprint, type Footprint } from "../footprint";
import type { HouseBlueprint } from "../houses/houseBlueprint";
import type { PlacedOpening } from "../houses/placeOpenings";
import type { WeatherState } from "../weather/weatherState";
import { weatherTemperature } from "../weather/weatherTemperature";
import { RoomAir } from "./RoomAir";
import { roomAcrossOf, roomShapeOf, type RoomAcross } from "./roomShape";

const SECONDS_PER_HOUR = 3600;
/** Metres over the sea of every settlement's floors: they all stand on ground laid level. */
const FLOORS_STAND = 2.5;
/** The share of the wind felt between houses, and of that at a wall it does not blow on. */
const BETWEEN_HOUSES = 0.6;
const IN_THE_LEE = 0.35;
/** Metres off the fire at which its heat stops growing: nobody stands nearer. */
const NEAREST = 0.9;
/** Degrees that a watt on every square metre of a body is worth. */
const SHINE_WARMS = 0.055;

/** A door or a window, as the air knows it. */
type Leaf = { readonly opening: PlacedOpening; readonly openShare: number };

type AirHouse = {
  readonly blueprint: HouseBlueprint;
  readonly footprint: Footprint;
};

type AirHearth = {
  readonly glow: number;
  readonly firePoint: { readonly x: number; readonly y: number; readonly z: number };
};

type Point = { readonly x: number; readonly y: number; readonly z: number };

/** One house's air, its fire, and what lets the weather in. */
export type AiredRoom = {
  readonly air: RoomAir;
  readonly across: RoomAcross;
  readonly footprint: Footprint;
  readonly hearth: AirHearth;
  readonly leaves: readonly Leaf[];
  readonly holes: {
    width: number;
    height: number;
    sill: number;
    openShare: number;
    wind: number;
  }[];
};

/**
 * The air in every house: warm under the roof, cold on the floor
 * (`RoomAir`), as its fire, its door and its shutters have it.
 *
 * It runs on the game's clock, like the weather, and works out for itself how
 * much of that has passed. So a night slept, a morning woken to and a date
 * chosen in the menu all find the rooms as they would have become.
 */
export class HouseAir {
  /** In the order of the houses: the place in the list is `VillageFires.houseInside`. */
  readonly rooms: readonly AiredRoom[];
  /** Degrees outside the houses at the last step. */
  outside = 10;
  private hours = Number.NaN;

  constructor(houses: readonly AirHouse[], hearths: readonly AirHearth[], leaves: readonly Leaf[]) {
    this.rooms = houses.map(({ blueprint, footprint }, index) => {
      const own = leaves.filter(({ opening }) => opening.houseName === blueprint.name);
      const holes = own.map(({ opening: { width, height, sill } }) => ({
        ...{ width, height, sill },
        openShare: 0,
        wind: 0,
      }));
      const air = new RoomAir(roomShapeOf(blueprint));
      const across = roomAcrossOf(blueprint);
      return { air, across, footprint, hearth: hearths[index]!, leaves: own, holes };
    });
  }

  /** Every step. */
  update(totalHours: number, weather: Readonly<WeatherState>): void {
    const passed = (totalHours - this.hours) * SECONDS_PER_HOUR;
    this.hours = totalHours;
    if (passed === 0) return;
    const { cover, precipitation } = weather;
    const outside = weatherTemperature(totalHours, FLOORS_STAND, cover, precipitation);
    this.outside = outside;
    for (const { air, hearth, leaves, holes } of this.rooms) {
      for (let i = 0; i < holes.length; i += 1) letIn(holes[i]!, leaves[i]!, weather);
      // The first step, and a clock turned back, have no time before them to go by.
      if (passed > 0) air.update(passed, outside, hearth.glow, holes);
      else air.settle(outside, hearth.glow, holes);
    }
  }

  /** The house a point is in, or -1. */
  houseAt({ x, y, z }: Point): number {
    if (y > 8) return -1;
    return this.rooms.findIndex(({ footprint }) => insideFootprint(footprint, x, z));
  }

  /** Degrees that the shine of a house's own fire adds to what a body there feels. */
  shineAt(house: number, { x, y, z }: Point): number {
    const room = this.rooms[house];
    if (!room || room.air.shines <= 0) return 0;
    const { firePoint } = room.hearth;
    const away = Math.max(NEAREST, Math.hypot(x - firePoint.x, y - firePoint.y, z - firePoint.z));
    // It shines out into the room, half a ball of it, and thins with the square of the distance.
    return (SHINE_WARMS * room.air.shines) / (2 * Math.PI * away * away);
  }
}

/** How far a leaf stands open now, and the wind that blows at the wall it is in. */
function letIn(
  hole: AiredRoom["holes"][number],
  leaf: Leaf,
  weather: Readonly<WeatherState>,
): void {
  hole.openShare = leaf.openShare;
  if (leaf.openShare === 0) return;
  const { outward } = leaf.opening;
  const { heading, wind } = weather;
  const straightIn = -(Math.sin(heading) * outward.x + Math.cos(heading) * outward.z);
  hole.wind = wind * BETWEEN_HOUSES * (IN_THE_LEE + (1 - IN_THE_LEE) * Math.max(0, straightIn));
}
