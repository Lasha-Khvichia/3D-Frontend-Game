import { BirdSong } from "./BirdSong";
import { CricketChorus } from "./CricketChorus";
import { FireSound } from "./fire/FireSound";
import { HouseCreaks } from "./HouseCreaks";
import { LeafRustle } from "./LeafRustle";
import { birdActivity, cricketActivity } from "./natureActivity";
import { PloughSound } from "./PloughSound";
import { RainSound } from "./RainSound";
import type { RecordedSounds } from "./recorded/RecordedSounds";
import { SeaSound } from "./sea/SeaSound";
import type { SoundWorld } from "./soundWorld";
import { WindSound } from "./WindSound";

/**
 * The sounds that are always going, following the world every drawn frame:
 * rain, wind, leaves and the sea (on the weather bus, which dips under
 * thunder), birds, crickets, a house's creaks, the nearest fire, and deep snow
 * giving way to the player.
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

  constructor(
    context: BaseAudioContext,
    weatherBus: AudioNode,
    into: AudioNode,
    noise: AudioBuffer,
    recorded: RecordedSounds,
  ) {
    this.rain = new RainSound(context, weatherBus, recorded);
    this.wind = new WindSound(context, weatherBus, recorded);
    this.leaves = new LeafRustle(context, weatherBus, recorded);
    this.birds = new BirdSong(context, into, recorded);
    this.crickets = new CricketChorus(context, into, recorded);
    this.creaks = new HouseCreaks(context, into, noise, recorded);
    this.fire = new FireSound(context, into, noise, recorded);
    this.sea = new SeaSound(context, weatherBus, recorded);
    this.plough = new PloughSound(context, into, noise, recorded);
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
  }

  /** A strike near enough to shake the house, heard at `at`. */
  shake(at: number): void {
    this.creaks.shake(at);
  }
}
