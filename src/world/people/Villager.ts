import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { VillageFires } from "../fire/VillageFires";
import { insideFootprint } from "../footprint";
import { FLOOR_TOP } from "../houses/layFloorBoards";
import type { VillageOpenings } from "../openings/VillageOpenings";
import type { Ground } from "../terrain/Ground";
import { Bearing } from "./Bearing";
import type { Outfit } from "./body/PersonBody";
import { taskAt, type Hour, type Task } from "./day/dayRules";
import type { Goal, HomePlaces } from "./day/homePlaces";
import { findPath } from "./paths/findPath";
import type { WalkGrid } from "./paths/walkGrid";
import { BLOW, LOG_SET, LOG_TAKEN, LOG_TAKES, type Chopping } from "./poses/chop";
import { turnTo, Walker } from "./Walker";
import type { Woodyard } from "./yard/Woodyard";

/** Metres a second: about his business, and out of the rain. */
const PACE = 1.3;
const HURRY = 1.9;
/** Metres his boots sink into deep snow, and how much each metre of it slows him. */
const SINKS = 0.36;
const HELD_BACK = 1.3;
/** He stops when somebody stands this near in front of him. */
const IN_THE_WAY = 1.05;
/** Metres from the middle of a doorway at which he opens it, and past which he shuts it behind him. */
const OPENS_AT = 0.92;
const SHUTS_AT = 1.25;
/** How far a door must stand open before he goes through. */
const WIDE_ENOUGH = 0.7;
/** Seconds he looks at a cold hearth before he lights it. */
const LIGHTS_AFTER = 2.2;
/** Metres within which he looks at somebody. */
const NOTICES = 5;

const OUTDOORS: readonly Task[] = ["chop", "visit", "bench"];

/** What he lives among. */
export type Surroundings = {
  readonly ground: Pick<Ground, "heightAt">;
  readonly grid: WalkGrid;
  readonly openings: VillageOpenings;
  readonly fires: VillageFires;
  snowAt(x: number, z: number): number;
};

/**
 * One villager, living his day.
 *
 * What he should be doing is worked out afresh from the hour and the weather
 * (`taskAt`) and never stored. This gets him there: he walks, opens his own door and
 * pulls it to behind him, bars it for the night, and waits for whoever stands in his way.
 * Seen from nowhere, or when the clock has jumped, he is simply where he should
 * be (`beThere`).
 */
export class Villager {
  readonly bearing = new Bearing();
  readonly walker: Walker;
  /** The ground between his feet, now and one step ago, to be drawn between. */
  readonly at = new Vector3();
  readonly was = new Vector3();
  headingWas = 0;
  outfit: Outfit = "day";
  task: Task = "fireside";
  readonly chopping: Chopping = {
    ...{ butt: new Vector3(), along: new Vector3(), edge: new Vector3(), log: new Vector3() },
  };
  private goal: Goal;
  /** Still to be done before he goes to where he is going: barring his door. */
  private toTheDoor = false;
  private atGoal = false;
  /** What he is getting up from: he stands up beside it, not in the middle of it. */
  private rising: Goal | null = null;
  private coldFor = 0;
  /** Seconds he still has for whoever is speaking with him. */
  private listening = 0;
  private readonly body = new Vector3();

  constructor(
    readonly name: string,
    readonly places: HomePlaces,
    readonly yard: Woodyard,
    private readonly around: Surroundings,
  ) {
    this.goal = places.goals.fireside;
    const { x, z, heading } = this.goal.spot;
    this.walker = new Walker(x, z, heading);
  }

  get isIndoors(): boolean {
    return insideFootprint(this.places.walls, this.walker.x, this.walker.z);
  }

  get isAwake(): boolean {
    return this.bearing.now !== "sleep";
  }

  /** Whether he is sitting, lying or working, and so does not turn round to whoever speaks to him. */
  get isBusy(): boolean {
    return (
      this.bearing.now !== "stand" && this.bearing.now !== "walk" && this.bearing.now !== "warm"
    );
  }

  /** Somebody speaks with him: he stops and turns to them, for so many seconds. */
  listen(seconds: number): void {
    this.listening = seconds;
  }

  /** Where the hour says he should be, at once. Nobody was there to see him go. */
  beThere(hour: Hour): void {
    this.task = taskAt(hour, false);
    this.goal = this.places.goals[this.task];
    const { x, z, heading } = this.goal.spot;
    this.walker.stand(x, z, heading);
    [this.atGoal, this.toTheDoor, this.rising] = [true, false, null];
    this.bearing.take(this.goal.doing, true);
    this.outfit = this.task === "sleep" ? "night" : "day";
    this.places.door.standAs(this.task === "sleep");
    if (this.task !== "sleep" && !this.places.hearth.isLit)
      this.around.fires.tend(this.places.hearth);
    if (this.bearing.now !== "chop") this.yard.layDown();
    this.settleFeet();
    this.was.copyFrom(this.at);
    this.headingWas = this.walker.heading;
  }

  /** One step of his life. `watched` is whether the player could see him change his clothes. */
  update(
    seconds: number,
    time: number,
    hour: Hour,
    player: Vector3,
    watched: boolean,
  ): "blow" | null {
    this.was.copyFrom(this.at);
    this.headingWas = this.walker.heading;
    this.decide(hour, watched);
    this.listening = Math.max(0, this.listening - seconds);
    if (this.listening > 0 && !this.isBusy && !this.rising) this.turnTo(player, seconds);
    else if (this.atGoal) this.beBusy(seconds);
    else this.goOn(seconds, hour, player, watched);
    const before = this.bearing.chopTime;
    this.bearing.pose(seconds, time, this.walker.speed, this.goal.top, this.chopping);
    this.settleFeet();
    this.lookAt(player, seconds);
    if (this.bearing.now !== "chop") return null;
    const { chopTime } = this.bearing;
    const log =
      chopTime < LOG_TAKEN || chopTime >= BLOW ? null : chopTime < LOG_SET ? "held" : "set";
    this.yard.follow(this.at, this.walker.heading, this.chopping, log, this.bearing.changed);
    return before < BLOW && chopTime >= BLOW ? "blow" : null;
  }

  private decide(hour: Hour, watched: boolean): void {
    const task = taskAt(hour, OUTDOORS.includes(this.task));
    if (task === this.task) return;
    // He finishes the log he is on, unless he is being rained on.
    if (this.bearing.now === "chop" && this.bearing.chopTime > 0.2 && this.atGoal) {
      if (this.bearing.chopTime < LOG_TAKES - 0.3) return;
    }
    const goal = this.places.goals[task];
    this.task = task;
    if (goal === this.goal && this.atGoal) return;
    if (this.atGoal) this.getUp(watched);
    this.goal = goal;
    this.atGoal = false;
    this.toTheDoor = task === "sleep" && !this.places.door.isBarred;
    this.setOut();
  }

  /** On his feet again, beside what he sat or lay on. */
  private getUp(watched: boolean): void {
    if (this.bearing.now === "chop") this.yard.layDown();
    this.bearing.take("stand");
    this.rising = this.goal.from === this.goal.spot ? null : this.goal;
    if (this.outfit === "night" && !watched) this.outfit = "day";
  }

  private setOut(): void {
    const to = this.toTheDoor ? this.places.atTheDoor : this.goal.from;
    const path = findPath(this.around.grid, this.walker, to);
    if (!path) console.warn(`${this.name} finds no way to go and ${this.task}`);
    // Never straight there: that is through a wall. He is put there where he stands.
    this.walker.walk(path ?? []);
  }

  private turnTo(player: Vector3, seconds: number): void {
    const { walker, bearing } = this;
    walker.step(0, seconds);
    walker.turn(Math.atan2(player.x - walker.x, player.z - walker.z), seconds);
    if (walker.speed < 0.05) bearing.take("stand");
  }

  private beBusy(seconds: number): void {
    const { spot, from, doing } = this.goal;
    this.walker.speed = 0;
    // Back to it, if he had turned round to somebody.
    if (!this.isBusy) this.walker.turn(spot.heading, seconds);
    this.bearing.take(doing);
    // Down on to the bench or the bed while his body bends to it.
    const share = from === spot ? 1 : this.bearing.changed;
    this.walker.x = from.x + (spot.x - from.x) * share;
    this.walker.z = from.z + (spot.z - from.z) * share;
    if (doing !== "warm") return;
    const { hearth } = this.places;
    this.coldFor = hearth.isLit ? 0 : this.coldFor + seconds;
    if (this.coldFor > LIGHTS_AFTER) this.around.fires.tend(hearth);
  }

  private goOn(seconds: number, hour: Hour, player: Vector3, watched: boolean): void {
    const { walker, bearing, goal } = this;
    // Up from the bench or out of bed first.
    if (this.rising) {
      const { spot, from } = this.rising;
      walker.x = spot.x + (from.x - spot.x) * bearing.changed;
      walker.z = spot.z + (from.z - spot.z) * bearing.changed;
      if (bearing.isSettled) this.rising = null;
      return;
    }
    if (walker.isWalking) {
      const wet = hour.falling > 0.15 ? HURRY : PACE;
      const deep = Math.min(SINKS, this.around.snowAt(walker.x, walker.z));
      const free = this.mayPass(player) && !this.isBlockedBy(player);
      walker.step(free ? wet / (1 + HELD_BACK * deep) : 0, seconds);
      bearing.take("walk");
      return;
    }
    walker.step(0, seconds);
    if (this.toTheDoor) {
      const { door, atTheDoor } = this.places;
      const { outward } = door.opening;
      bearing.take("stand");
      if (!walker.turn(Math.atan2(outward.x, outward.z), seconds)) return;
      this.body.set(atTheDoor.x, 1, atTheDoor.z);
      if (!door.isBarred) this.around.openings.use(door, "bar", this.body);
      this.toTheDoor = false;
      this.setOut();
      return;
    }
    if (!walker.turn(goal.spot.heading, seconds)) return void bearing.take("stand");
    if (goal.doing === "sleep" && !watched) this.outfit = "night";
    this.atGoal = true;
    bearing.take(goal.doing);
  }

  /** Opens his own door as he comes to it, and shuts it once he is through. False while he has to wait for it. */
  private mayPass(player: Vector3): boolean {
    const { door } = this.places;
    const { centre } = door.opening;
    const { walker, body } = this;
    body.set(walker.x, 1, walker.z);
    const away = Math.hypot(walker.x - centre.x, walker.z - centre.z);
    const end = this.toTheDoor ? this.places.atTheDoor : this.goal.from;
    // By the walls, not by the line of the door: his yard is beside the house, not before it.
    const goesOut = !insideFootprint(this.places.walls, end.x, end.z);
    const isOut = !this.isIndoors;
    if (goesOut === isOut) {
      const clear = Math.hypot(player.x - centre.x, player.z - centre.z) > SHUTS_AT;
      if (door.isOpen && away > SHUTS_AT && away < SHUTS_AT + 1.5 && clear) door.pullShut();
      return true;
    }
    if (away > OPENS_AT) return true;
    if (door.isBarred) {
      // Only from inside: barred against him, he can but wait.
      if (!isOut) this.around.openings.use(door, "bar", body);
      return false;
    }
    if (!door.isOpen) this.around.openings.use(door, "push", body);
    return door.openShare > WIDE_ENOUGH;
  }

  private isBlockedBy(player: Vector3): boolean {
    const [dx, dz] = [player.x - this.walker.x, player.z - this.walker.z];
    const far = Math.hypot(dx, dz);
    if (far > IN_THE_WAY || Math.abs(player.y - this.at.y - 0.9) > 1.4) return false;
    return Math.abs(turnTo(this.walker.heading, Math.atan2(dx, dz))) < 0.95;
  }

  private settleFeet(): void {
    const { x, z } = this.walker;
    const { ground } = this.around;
    const floor = ground.heightAt(x, z);
    this.at.set(x, floor + (this.isIndoors ? FLOOR_TOP : 0), z);
    if (!this.isIndoors) this.at.y += Math.max(0, this.around.snowAt(x, z) - SINKS);
  }

  private lookAt(player: Vector3, seconds: number): void {
    const [dx, dz] = [player.x - this.at.x, player.z - this.at.z];
    const far = Math.hypot(dx, dz);
    const cares = far < NOTICES && this.isAwake && this.bearing.now !== "chop";
    const right = cares ? turnTo(this.walker.heading, Math.atan2(dx, dz)) : null;
    this.bearing.look(
      right,
      Math.atan2(player.y + 0.7 - this.at.y - 1.6, Math.max(0.6, far)),
      seconds,
    );
  }
}
