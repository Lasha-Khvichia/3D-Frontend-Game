import { SEA_LEVEL } from "../terrain/terrainConstants";
import type { WeatherState } from "../weather/weatherState";
import { hollowAt, nightAir, nightStillness } from "./coldPool";
import type { HouseAir } from "./HouseAir";
import { riseAt } from "./risingAir";

/** Metres from the middle of the body to its feet and to its face. */
const TO_THE_FEET = 0.8;
const TO_THE_FACE = 0.7;
/** Metres the player goes before the shape of the land round them is measured again. */
const MEASURED_EVERY = 12;
/** Metres over the ground past which its hollows are not felt, nor asked for. */
const HOLLOWS_FELT = 150;

type Place = { readonly x: number; readonly y: number; readonly z: number };

/** What the air round the player hangs on, besides where they are. */
export type AirMoment = {
  readonly totalHours: number;
  /** On the ground under the player, and where they are. */
  readonly weather: Readonly<WeatherState>;
  readonly aloft: Readonly<WeatherState>;
  /** Metres of air under the feet; 0 for whoever is not flying. */
  readonly clearance: number;
  readonly sunHeight: number;
  /** 0 dry to 1 soaked ground, and 0 bare to 1 white. */
  readonly wet: number;
  readonly snow: number;
  /** How thick the cloud over the player is, or would be on a damper day, and round them. */
  readonly column: number;
  readonly inCloud: number;
};

/**
 * The air where the player is: how warm it is at the face and at the feet,
 * and whether it is rising. Indoors it is the room's own (`HouseAir`);
 * outside it is the weather's, with the night's cold air lying in the hollows
 * (`coldPool`) and the day's warm air going up off the ground (`risingAir`).
 */
export class AirHere {
  /** The house the player is in, or -1. */
  house = -1;
  /** Degrees at the face, the waist and the feet. */
  face = 10;
  waist = 10;
  feet = 10;
  /** Metres a second the air goes up at, or down if negative. */
  rises = 0;
  /** How far the night's air has settled into layers here, 0 to 1. */
  stillness = 0;
  private hollow = 0;
  private readonly measured = { x: Infinity, z: Infinity };

  constructor(
    private readonly houses: HouseAir,
    private readonly ground: {
      heightAt(x: number, z: number): number;
      inlandAt(x: number, z: number): number;
    },
  ) {}

  /** Every step, once the houses' air has been worked out. */
  update(body: Place, moment: AirMoment): void {
    const { totalHours, weather, aloft, clearance, sunHeight } = moment;
    this.house = this.houses.houseAt(body);
    this.stillness = nightStillness(totalHours, weather.cover, weather.wind);
    const room = this.houses.rooms[this.house];
    if (room) {
      this.face = room.air.at(body.y + TO_THE_FACE);
      this.waist = room.air.at(body.y);
      this.feet = room.air.at(body.y - TO_THE_FEET);
      this.rises = 0;
      return;
    }
    this.measureHollow(body, clearance);
    const degrees = aloft.temperature + nightAir(this.stillness, this.hollow, clearance);
    this.face = this.waist = this.feet = degrees;
    const { cover, darkness } = weather;
    const overLand = this.ground.inlandAt(body.x, body.z) > 0;
    const from = { sunHeight, cover, darkness, wet: moment.wet, snow: moment.snow, overLand };
    const at = { altitude: body.y - SEA_LEVEL, clearance };
    this.rises = clearance > 0 ? riseAt(from, at, moment.column, moment.inCloud) : 0;
  }

  /** Only near the ground, and only as the player moves: it asks the land for nine heights. */
  private measureHollow(body: Place, clearance: number): void {
    if (this.stillness < 0.01 || clearance > HOLLOWS_FELT) return;
    const { measured, ground } = this;
    if (Math.hypot(body.x - measured.x, body.z - measured.z) < MEASURED_EVERY) return;
    [measured.x, measured.z] = [body.x, body.z];
    this.hollow = hollowAt((x, z) => Math.max(SEA_LEVEL, ground.heightAt(x, z)), body);
  }
}
