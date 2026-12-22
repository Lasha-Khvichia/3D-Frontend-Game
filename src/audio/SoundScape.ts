import type { Scene } from "@babylonjs/core/scene";
import type { Stride } from "../player/StrideTracker";
import { readPaused } from "../ui/bridge";
import type { Underfoot } from "../world/GroundSurfaces";
import type { WaterSound } from "../world/water/PlayerInWater";
import type { Strike } from "../world/weather/storm/lightningStrikes";
import { AmbientSounds } from "./AmbientSounds";
import { AudioPause } from "./AudioPause";
import { createLimiter } from "./createLimiter";
import { DEED_GROUPS, type WorldDeed } from "./deeds/deedGroups";
import { AT_HAND, DeedSound, type HeardFrom } from "./deeds/DeedSound";
import { FootstepSound } from "./footsteps/FootstepSound";
import { brownNoise, whiteNoise } from "./noiseBuffers";
import { playThunder } from "./playThunder";
import { playWater } from "./playWater";
import { RecordedSounds } from "./recorded/RecordedSounds";
import { rightOf } from "./rightOf";
import { SoundMixer, type Channels, type SoundGroup } from "./SoundMixer";
import type { SoundWorld } from "./soundWorld";
import { UnderwaterHearing } from "./UnderwaterHearing";

/** How far rain, wind, leaves and the sea dip while thunder rolls, so it is heard over them. */
const UNDER_THUNDER = 0.5;
/** How loud a recorded splash and stroke are: the hardest of each. */
const WATER_LEVEL = { splash: 0.5, stroke: 0.15 } as const;
/** Metres: a strike nearer than this shakes the house the player is in. */
const SHAKES_WITHIN = 1500;

type Place = { readonly x: number; readonly y: number; readonly z: number };

/**
 * Every sound of the world: rain, wind, leaves, the sea, thunder, birds,
 * crickets, a house's creaks, fires, footsteps, the water, and what is done
 * with doors, tools and swords. Each plays its recording
 * (`RecordedSounds`); one with no file is made in code with Web Audio.
 *
 * Run on real time every drawn frame, not in the simulation step, and
 * silent while paused (`AudioPause`). Browsers keep sound off until the
 * player clicks or presses a key, so it starts at the first of either.
 */
export class SoundScape {
  private readonly context = new AudioContext();
  private readonly master = this.context.createGain();
  /** Each group's own volume, from the settings. */
  private readonly mixer = new SoundMixer(this.context);
  /** Rain, wind, leaves and the sea: one level, so thunder can lower them together. */
  private readonly weatherBus = this.context.createGain();
  private readonly channels: Channels;
  /** Two more ways in: thunder does not dip under itself, and a splash is in the water. */
  private readonly peals: AudioNode;
  private readonly splashes: AudioNode;
  /** Everything goes through it to the master, and is muffled there under water. */
  private readonly hearing: UnderwaterHearing;
  private readonly ambient: AmbientSounds;
  private readonly recorded: RecordedSounds;
  private readonly steps: FootstepSound;
  private readonly deeds: DeedSound;
  private readonly rumble: AudioBuffer;
  private readonly hiss: AudioBuffer;
  private readonly pause: AudioPause;
  private volume = 0.7;

  constructor(
    scene: Scene,
    private readonly world: SoundWorld,
  ) {
    const context = this.context;
    this.master.gain.value = 0;
    this.master.connect(createLimiter(context, context.destination));
    this.rumble = brownNoise(context, 12);
    this.hiss = whiteNoise(context, 2);
    this.recorded = new RecordedSounds(context);
    const { mixer, master, weatherBus, rumble, hiss, recorded } = this;
    const murmur = mixer.channel("water", master);
    this.hearing = new UnderwaterHearing(context, master, murmur, rumble, recorded);
    const { fromAbove, inWater } = this.hearing;
    weatherBus.connect(fromAbove);
    this.channels = {
      weather: mixer.channel("weather", weatherBus),
      water: mixer.channel("water", weatherBus),
      footsteps: mixer.channel("footsteps", fromAbove),
      animals: mixer.channel("animals", fromAbove),
      houses: mixer.channel("houses", fromAbove),
      tools: mixer.channel("tools", fromAbove),
    };
    this.peals = mixer.channel("weather", fromAbove);
    this.splashes = mixer.channel("water", inWater);
    this.ambient = new AmbientSounds(context, this.channels, hiss, recorded);
    this.steps = new FootstepSound(context, this.channels.footsteps, hiss, recorded);
    this.deeds = new DeedSound(context, hiss, recorded);
    this.pause = new AudioPause(context, this.master);
    const wake = (): void => void context.resume();
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    scene.onBeforeRenderObservable.add(() => this.update());
  }

  /** Whether sound is playing yet: the browser holds it until a click or key. */
  get listening(): boolean {
    return this.context.state === "running";
  }

  /** From the settings, 0 silent to 1 full: all sound together, and each group's share of it. */
  setVolumes(all: number, groups: Readonly<Record<SoundGroup, number>>): void {
    this.volume = all;
    this.mixer.setVolumes(groups);
  }

  /** Thunder for a strike, arriving when its sound would, with the rain dipping under it. */
  thunder(strike: Readonly<Strike>): void {
    if (!this.listening) return;
    const indoors = this.world.indoors();
    const peal = playThunder(
      this.context,
      this.peals,
      this.rumble,
      this.hiss,
      this.recorded,
      strike.distance,
      indoors,
    );
    const level = this.weatherBus.gain;
    // Thunder turned down has less to be heard over.
    const dip = 1 - (1 - UNDER_THUNDER) * this.mixer.volumeOf("weather");
    level.setTargetAtTime(dip, peal.start, 0.15);
    level.setTargetAtTime(1, peal.end, 0.8);
    if (strike.distance < SHAKES_WITHIN) this.ambient.shake(peal.start);
  }

  /** A footstep, a jump or a landing on this ground. */
  footstep(underfoot: Readonly<Underfoot>, stride: Stride): void {
    if (this.listening) this.steps.play(underfoot, stride);
  }

  /** Something done once, by the player's own hands or, with a `place`, out in the world. */
  deed(what: WorldDeed, strength = 1, place?: Place): void {
    if (!this.listening) return;
    const from = place ? this.from(place) : AT_HAND;
    this.deeds.play(what, strength, from, this.channels[DEED_GROUPS[what]]);
  }

  /** The player falling into water, or an arm of theirs coming down in it. */
  water(sound: WaterSound): void {
    if (!this.listening) return;
    const { context, recorded, splashes } = this;
    if (!recorded.has(sound.kind)) return playWater(context, splashes, this.hiss, sound);
    const level = WATER_LEVEL[sound.kind] * (0.4 + 0.6 * sound.strength);
    const pitch = 0.9 + Math.random() * 0.2;
    recorded.play(sound.kind, splashes, context.currentTime + 0.005, level, pitch);
  }

  /** Where a place is heard from: how far off, and to which side. */
  private from(place: Place): HeardFrom {
    const { position, rotation } = this.world.listener;
    const [dx, dz] = [place.x - position.x, place.z - position.z];
    const away = Math.hypot(dx, place.y - position.y, dz);
    return { away, right: rightOf(dx, dz, rotation.y) };
  }

  private update(): void {
    if (readPaused()) return this.pause.hold();
    this.pause.release();
    if (!this.listening) return;
    this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.2);
    this.hearing.update(this.world.underWater());
    this.ambient.update(this.world);
  }
}
