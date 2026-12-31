import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { cloudLeftOver, SHADOW_ALTITUDE, SHADOW_DARKNESS, WEATHER_TILE } from "./cloudLayer";
import { cloudShadeAt, cloudThickAt } from "./cloudShadeAt";
import type { CloudNoise } from "./noise/buildCloudNoise";

/**
 * How much dark weather holds its cover back from full. At full cover every
 * lump merges into one even sheet and a storm has no shape; a black storm
 * drawn at 82% keeps thick and thin parts, while a plain overcast is left as
 * it was. The shadows take the same cover.
 */
const STORM_BREAK = 0.2;
/**
 * Under a blue sky the columns of warm air stand closer together than clouds
 * do: this many times, in the clouds' own pattern at this much cover.
 */
const CLOSER = 3;
const COLUMNS_SHOW = 0.5;

/**
 * The clouds' side of the weather: how much of the sky is cloud, which way
 * the wind blows it, and how far it has blown. Cover and wind are the
 * weather's (`Weather`); this carries the clouds along.
 *
 * The drift runs on real seconds, not game hours. A game day is twenty
 * minutes, and wind on the game clock would race clouds across the sky like
 * a time-lapse.
 */
export class CloudWeather {
  /** 0 is a clear sky, 1 overcast: the weather's cover, held back in a storm (`STORM_BREAK`). */
  cover = 0;
  /** 0 a bright sky, 1 a black storm: how much of the sky's light the clouds lose. */
  darkness = 0;
  /** Metres the wind has carried the clouds, kept inside one weather repeat. */
  readonly drift = { x: 0, z: 0 };
  /** Metres the lumps inside each cloud have risen: how clouds change shape as they go. */
  rise = 0;
  /** Metres a second at cloud height, and the way it blows towards. */
  private speed = 12;
  private heading = Math.PI / 2;
  private noise: CloudNoise | null = null;
  /** The columns with no cloud on them. The wind carries both. */
  private readonly dry = { cover: COLUMNS_SHOW, drift: this.drift, rise: 0 };

  /** The noise the clouds are made of, once the worker has built it. Until then there is no cloud. */
  setNoise(noise: CloudNoise): void {
    this.noise = noise;
  }

  /**
   * Cover, and the wind at the ground. Wind a kilometre and more up blows
   * about twice as hard, and never quite stops.
   */
  setWeather(cover: number, darkness: number, groundWind: number, heading: number): void {
    this.cover = Math.min(1 - STORM_BREAK * darkness, cover);
    this.darkness = darkness;
    this.speed = 5 + 1.8 * groundWind;
    this.heading = heading;
  }

  advance(seconds: number): void {
    this.drift.x = (this.drift.x + Math.sin(this.heading) * this.speed * seconds) % WEATHER_TILE;
    this.drift.z = (this.drift.z + Math.cos(this.heading) * this.speed * seconds) % WEATHER_TILE;
    this.rise = (this.rise + seconds * 1.6) % WEATHER_TILE;
  }

  /** How much cloud stands between a point and a light in direction `toward`, 0 to 1. */
  coverToward(point: Vector3, toward: Vector3): number {
    const left = cloudLeftOver(point.y);
    if (!this.noise || toward.y <= 0.02 || left <= 0) return 0;
    const along = Math.max(0, SHADOW_ALTITUDE - point.y) / toward.y;
    const [x, z] = [point.x + toward.x * along, point.z + toward.z * along];
    return left * cloudShadeAt(this.noise, this, x, z);
  }

  /** How thick the cloud is round a point: 0 in clear air, 1 where a flier sees only white. */
  thicknessAt(point: Vector3): number {
    return this.noise ? cloudThickAt(this.noise, this, point) : 0;
  }

  /**
   * How much of a column of warm air stands over a point (`risingAir.ts`):
   * under every cloud, and in places where the air is too dry to make one.
   */
  columnOver(point: Vector3): number {
    if (!this.noise) return 0;
    this.dry.rise = this.rise;
    const unseen = cloudShadeAt(this.noise, this.dry, point.x * CLOSER, point.z * CLOSER);
    return Math.max(unseen, cloudShadeAt(this.noise, this, point.x, point.z));
  }

  /** Share of direct light from `toward` reaching a point: what the shadow shader works out too. */
  lightReaching(point: Vector3, toward: Vector3): number {
    return 1 - SHADOW_DARKNESS * this.coverToward(point, toward);
  }
}
