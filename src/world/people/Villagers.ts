import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { lookReachesBox } from "../../player/aim/lookReachesBox";
import type { ModelQuality } from "../../settings/gameSettings";
import { MODEL_REACH } from "../models/modelReach";
import { createRockCollider } from "../rocks/createRockCollider";
import { throwLightBack } from "./body/bodyMaterials";
import type { Level } from "./body/loadBody";
import type { PersonBody } from "./body/PersonBody";
import type { Hour } from "./day/dayRules";
import type { Villager } from "./Villager";
import { turnTo } from "./Walker";

/** Metres to which each level is drawn on High. Past the last he is a few pixels, and is not. */
const DRAWN_TO: readonly (readonly [Level, number])[] = [
  ["near", 9],
  ["mid", 34],
  ["far", 170],
];
/** Metres past which nobody watches him walk: he is simply where the hour says. */
const UNSEEN = 200;
/** A clock that moves this many hours in one step was moved by hand, or by a night's sleep. */
const JUMPED = 0.1;
/** Far off he bends his joints only every so many steps. */
const FAR_STEPS = 3;

/** What the player bumps into: narrower than him, and too high to be climbed. */
const GIRTH = 0.27;
const TALL = 2.5;
/** Metres from which he can be spoken to. */
const HEARS = 2.6;

export type Person = { readonly villager: Villager; readonly body: PersonBody };
type BlowListener = (at: Vector3) => void;

/**
 * Everybody who lives in the world, one step at a time: near the player they
 * walk and work, and are drawn as finely as they are near; far off they are only
 * known to be somewhere.
 */
export class Villagers {
  private readonly people: readonly (Person & { readonly block: Mesh })[];
  private hours = Number.NaN;
  private steps = 0;
  private reach = 1;
  private blow: BlowListener = () => {};

  constructor(scene: Scene, people: readonly Person[]) {
    this.people = people.map((person) => ({
      ...person,
      block: createBlock(scene, person.villager.name),
    }));
  }

  /** Tells `listener` where an axe comes down. */
  onBlow(listener: BlowListener): void {
    this.blow = listener;
  }

  setQuality(quality: ModelQuality): void {
    this.reach = MODEL_REACH[quality];
  }

  /**
   * `hourOf` is what the hour looks like to one of them; `houseInside` is the
   * house the player is in, by name, or null; `daylight` is 0 at night and 1 by day.
   */
  update(
    seconds: number,
    hours: number,
    hourOf: (villager: Villager) => Hour,
    player: Vector3,
    houseInside: string | null,
    daylight: number,
  ): void {
    const jumped = !(Math.abs(hours - this.hours) < JUMPED);
    this.hours = hours;
    this.steps += 1;
    // Breathing and swaying go by the steps of the game, so they stop when it is paused.
    const time = this.steps / 60;
    for (const { villager, body, block } of this.people) {
      const away = Math.hypot(player.x - villager.at.x, player.z - villager.at.z);
      const hour = hourOf(villager);
      if (jumped || away > UNSEEN) villager.beThere(hour);
      const watched = houseInside === villager.places.house.blueprint.name;
      const did = villager.update(seconds, time, hour, player, watched);
      villager.yard.update(seconds);
      if (did === "blow") {
        villager.yard.splitLog();
        this.blow(villager.at);
      }
      const level = this.levelAt(away);
      body.show(level, villager.outfit);
      // Indoors only the fire lights him.
      throwLightBack(body.materials, villager.isIndoors ? daylight * 0.25 : daylight);
      const bends = level !== "far" || jumped || this.steps % FAR_STEPS === 0;
      if (level && bends) body.take(villager.bearing.figure);
      block.position.copyFrom(villager.at);
      block.checkCollisions = villager.isAwake;
      block.computeWorldMatrix(true);
    }
  }

  /** Draws everybody between their last two steps. */
  present(progress: number): void {
    for (const { villager, body } of this.people) {
      const { was, at, headingWas, walker } = villager;
      Vector3.LerpToRef(was, at, progress, body.root.position);
      body.root.rotation.y = headingWas + turnTo(headingWas, walker.heading) * progress;
    }
  }

  /** Whom the player is looking at, near enough to speak to. */
  lookedAt(from: Vector3, facing: Vector3): Villager | null {
    for (const { villager } of this.people) {
      if (!villager.isAwake) continue;
      const { x, y, z } = villager.at;
      low.set(x - 0.4, y, z - 0.4);
      high.set(x + 0.4, y + 1.9, z + 0.4);
      if (lookReachesBox(from, facing, low, high, HEARS)) return villager;
    }
    return null;
  }

  /** For the loading frames: everybody drawn at every level, whatever the hour. */
  drawForLoading(on: boolean): void {
    for (const { body } of this.people) body.drawEverything(on);
  }

  private levelAt(away: number): Level | null {
    return DRAWN_TO.find(([, until]) => away < until * this.reach)?.[0] ?? null;
  }
}

const low = new Vector3();
const high = new Vector3();

/** An upright post that goes where he goes. No material: from inside it, every way is out. */
function createBlock(scene: Scene, name: string): Mesh {
  const outline = Array.from({ length: 8 }, (_, index) => {
    const angle = (index / 8) * Math.PI * 2;
    return [Math.cos(angle) * GIRTH, Math.sin(angle) * GIRTH] as const;
  });
  const block = createRockCollider(scene, `${name}-block`, outline, [0, 0], 0, TALL);
  block.unfreezeWorldMatrix();
  return block;
}
