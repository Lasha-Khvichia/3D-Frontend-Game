import { BirdSong } from "./BirdSong";
import { CricketChorus } from "./CricketChorus";
import { FireSound } from "./fire/FireSound";
import { HouseCreaks } from "./HouseCreaks";
import { LeafRustle } from "./LeafRustle";
import { birdActivity, cricketActivity } from "./natureActivity";
import { PloughSound } from "./PloughSound";
import { RainSound } from "./RainSound";
import type { RecordedSounds } from "./recorded/RecordedSounds";
import { RocketSound } from "./RocketSound";
import { RushSound } from "./RushSound";
import { SeaSound } from "./sea/SeaSound";
import type { Channels } from "./SoundMixer";
import type { SoundWorld } from "./soundWorld";
import { WindSound } from "./WindSound";

/**
 * The sounds that are always going, following the world every drawn frame:
 * rain, wind, leaves, the sea, birds, crickets, a house's creaks, the nearest
 * fire, deep snow giving way to the player, the air rushing past a flier and
 * the broom's rocket. Each goes into its group's channel, which has its own
 * volume.
 */
export class AmbientSounds {
  private readonly rain: RainSound;
  private readonly wind: WindSound;
  private readonly leaves: LeafRustle;
  private readonly birds: BirdSong;
  private readonly crickets: CricketChorus;
  private readonly creaks: HouseCreaks;
  private readonly fire: FireSound;
  private readonly sea: SeaSound;
  private readonly plough: PloughSound;
  private readonly rush: RushSound;
  private readonly rocket: RocketSound;

  constructor(
    context: BaseAudioContext,
    into: Channels,
    noise: AudioBuffer,
    recorded: RecordedSounds,
  ) {
    this.rain = new RainSound(context, into.weather, recorded);
    this.wind = new WindSound(context, into.weather, recorded);
    this.leaves = new LeafRustle(context, into.weather, recorded);
    this.birds = new BirdSong(context, into.animals, recorded);
    this.crickets = new CricketChorus(context, into.animals, recorded);
    this.creaks = new HouseCreaks(context, into.houses, noise, recorded);
    this.fire = new FireSound(context, into.houses, noise, recorded);
    this.sea = new SeaSound(context, into.water, recorded);
    this.plough = new PloughSound(context, into.footsteps, noise, recorded);
    this.rush = new RushSound(context, into.weather, recorded);
    this.rocket = new RocketSound(context, into.tools, recorded);
  }

  update(world: SoundWorld): void {
    const { weather, dayNight, listener } = world;
    const indoors = world.indoors();
    this.rain.update(weather, indoors);
    this.wind.update(weather, indoors);
    this.leaves.update(world.trees, listener.position, listener.rotation.y, weather.wind, indoors);
    const { sunHeight } = dayNight.sunAndMoon;
    const dayOfYear = dayNight.dayNumber % 365;
    this.birds.update(birdActivity(dayOfYear, dayNight.currentHour, sunHeight, weather), indoors);
    this.crickets.update(cricketActivity(sunHeight, weather), indoors);
    this.creaks.update(world.insideHouse(), weather);
    this.fire.update(world.fires, listener.position, listener.rotation.y);
    this.sea.update(world.sea(), indoors);
    this.plough.update(world.ploughing());
    this.rush.update(world.airSpeed());
    this.rocket.update(world.rocket());
  }

  /** A strike near enough to shake the house, heard at `at`. */
  shake(at: number): void {
    this.creaks.shake(at);
  }
}
