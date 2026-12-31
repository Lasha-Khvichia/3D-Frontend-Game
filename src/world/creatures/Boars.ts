import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { PLAYER_HEIGHT } from "../../player/createPlayerBean";
import { createSeededRandom, seedFromText } from "../houses/seededRandom";
import type { Ground } from "../terrain/Ground";
import { Boar } from "./Boar";
import { gruntOf } from "./boarCries";
import { thinkFor } from "./boarBrain";
import { boarDens, type Den } from "./boarDens";
import { BoarHerd } from "./BoarHerd";
import { boarDeaths, notBackYet, owedDeaths, restoreBoarDeaths, returnsAt } from "./boarReturn";
import { standsAt, walkBoar, type BoarCountry } from "./walkBoar";

/** Metres from the player within which boars move and are drawn; past it they wait. */
const AWAKE_WITHIN = 220;
/** A sword's reach from the eye, plus a boar's own bulk, and half the arc it cuts. */
const SWORD_REACH = 3.1;
const SWORD_ARC = 0.95;
const SWORD_DAMAGE = 25;
/** Metres at which a charge connects, and how far over a boar's back it still does. */
const GORE_REACH = 1.3;
const GORE_HEIGHT = 1.4;
/** Seconds a dead boar lies before it is gone. */
export const LIES_FOR = 25;

export type Gore = { fromX: number; fromZ: number };
type CryListener = (what: "grunt" | "squeal", strength: number, at: Readonly<Boar>) => void;

/**
 * Every wild boar on the island, living at its den.
 *
 * Only the boars within 220 m of the player move or are drawn; the rest wait
 * where they are, which is what keeps forty boars cheap. A sword cut and a
 * charge are both worked out here, by distance and bearing rather than by
 * picking meshes — nothing about a boar is pickable.
 */
export class Boars {
  readonly herd: BoarHerd;
  readonly all: Boar[] = [];
  private readonly shown: Boar[] = [];
  private readonly gores: Gore[] = [];
  private readonly random = createSeededRandom(seedFromText("boar-moods"));
  private readonly place = createSeededRandom(seedFromText("boar-places"));
  /** Deaths a save holds for boars not here yet, and the hour it was read at. */
  private owed: Record<string, number> = {};
  private owedAt = 0;
  private country: BoarCountry = { snowOver: () => 0, keepOffTrunks: () => {} };
  private cry: CryListener = () => {};

  constructor(
    scene: Scene,
    private readonly ground: Ground,
  ) {
    this.herd = new BoarHerd(scene);
    for (const boar of this.settle(boarDens(ground))) boar.y = ground.heightAt(boar.x, boar.z);
  }

  /**
   * Boars for dens found after the start: a bigger world's wild dens. Each
   * is stood on the ground when it first wakes, because reading the ground
   * under a den kilometres off would grow its tile on the page.
   */
  addDens(dens: readonly Den[]): void {
    const added = this.settle(dens);
    for (const boar of added) boar.y = Number.NaN;
    restoreBoarDeaths(added, this.owed, this.owedAt, LIES_FOR);
    this.owed = owedDeaths(this.all, this.owed);
  }

  /** Lays the boars a save says are dead back down; keeps the rest for boars still to come. */
  restoreDeaths(deaths: Readonly<Record<string, number>>, hours: number): void {
    restoreBoarDeaths(this.all, deaths, hours, LIES_FOR);
    this.owed = owedDeaths(this.all, deaths);
    this.owedAt = hours;
  }

  /** The snow they walk in and the trees they go round, once there are any. */
  settleIn(country: BoarCountry): void {
    this.country = country;
  }

  /** Tells `listener` whenever a boar is heard: how hard it cries, 0 to 1, and which one. */
  onCry(listener: CryListener): void {
    this.cry = listener;
  }

  /** Every boar dead and not back yet, by id, with the hour it died: what the save keeps. */
  deaths(hours: number): Record<string, number> {
    return { ...notBackYet(this.owed, hours), ...boarDeaths(this.all) };
  }

  /** Moves the boars near `player` on. Returns the charges that landed this step. */
  update(seconds: number, player: Vector3, hours: number): readonly Gore[] {
    this.gores.length = 0;
    this.shown.length = 0;
    for (const boar of this.all) {
      if (boar.diedAt !== null && hours >= returnsAt(boar.diedAt)) {
        boar.revive(boar.den.x + this.random() * 8 - 4, boar.den.z + this.random() * 8 - 4);
      }
      const away = Math.hypot(boar.x - player.x, boar.z - player.z);
      if (away > AWAKE_WITHIN) continue;
      if (Number.isNaN(boar.y)) boar.y = standsAt(this.ground, this.country, boar.x, boar.z);
      const before = boar.mood;
      thinkFor(boar, player.x, player.z, seconds, this.random);
      const grunt = gruntOf(boar, before, away, seconds);
      if (grunt > 0) this.cry("grunt", grunt, boar);
      if (boar.alive) walkBoar(boar, this.ground, this.country, seconds);
      const near = Math.hypot(boar.x - player.x, boar.z - player.z) < GORE_REACH;
      const overhead = player.y - PLAYER_HEIGHT / 2 - boar.y > GORE_HEIGHT;
      if (boar.mood === "charge" && near && !overhead) {
        this.gores.push({ fromX: boar.x, fromZ: boar.z });
        boar.setMood("recover", 1.1);
      }
      if (boar.alive || boar.moodTime < LIES_FOR) this.shown.push(boar);
    }
    this.herd.draw(this.shown);
    return this.gores;
  }

  /** A sword swung from the eye along `facing`. Returns how many boars it cut. */
  strike(eye: Vector3, facing: Vector3, hours: number): number {
    const flat = Math.hypot(facing.x, facing.z) || 1;
    let cut = 0;
    for (const boar of this.all) {
      if (!boar.alive || Math.abs(boar.y + 0.6 - eye.y) > 2) continue;
      const [dx, dz] = [boar.x - eye.x, boar.z - eye.z];
      const far = Math.hypot(dx, dz);
      if (far > SWORD_REACH) continue;
      const along = (dx * facing.x + dz * facing.z) / flat / (far || 1);
      if (far > 0.5 && Math.acos(Math.max(-1, Math.min(1, along))) > SWORD_ARC) continue;
      const killed = boar.hit(SWORD_DAMAGE, eye.x, eye.z, hours);
      this.cry("squeal", killed ? 1 : 0.6, boar);
      cut += 1;
    }
    return cut;
  }

  /** Puts each den's boars round it, from one seeded stream, in the order the dens come. */
  private settle(dens: readonly Den[]): Boar[] {
    const added: Boar[] = [];
    for (const den of dens) {
      for (let one = 0; one < den.boars; one += 1) {
        const [angle, far] = [this.place() * Math.PI * 2, 3 + this.place() * 10];
        const [x, z] = [den.x + Math.sin(angle) * far, den.z + Math.cos(angle) * far];
        added.push(new Boar(`${den.id}-${one}`, den, x, z, this.place() * Math.PI * 2));
      }
    }
    this.all.push(...added);
    return added;
  }
}
