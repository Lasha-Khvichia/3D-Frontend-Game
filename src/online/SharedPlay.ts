import type { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { World } from "../game/buildWorld";
import { daylightOn } from "../game/liveTheirDay";
import type { GameSave } from "../save/GameSave";
import { readSettings } from "../settings/settingsStore";
import { readPaused } from "../ui/bridge";
import { FriendBody } from "./FriendBody";
import type { FriendClock } from "./FriendClock";
import { readMessage, readMoment, writeMoment, type FriendMessage } from "./friendMessages";
import { friendPlace } from "./friendPlace";
import { FriendTrack, type Shown } from "./FriendTrack";
import type { PeerLink } from "./PeerLink";
import { SharedDeeds } from "./SharedDeeds";
import { describeWorld, enterWorld } from "./visitWorld";

/** Steps between two of our places sent, and between two looks for something new done here. */
const MOVES_EVERY = 3;
const DEEDS_EVERY = 6;
/** Share of the gap to the real clock made up each step, and the milliseconds past which it is jumped. */
const EASES = 0.02;
const JUMPS_AT = 250;
/** Milliseconds of silence after which the friend is gone. A hidden tab still speaks once a second. */
const SILENT_FOR = 15_000;

/** Two games joined: from the moment the friend is reached until the link ends. */
export class SharedPlay {
  private readonly body: FriendBody;
  private readonly track = new FriendTrack();
  private readonly shown: Shown = {
    ...{ at: new Vector3(), yaw: 0, pitch: 0, way: "walk", paused: false },
  };
  /** Null for a guest who has not been told of the world yet. */
  private deeds: SharedDeeds | null = null;
  /** The host's clock, for a guest. */
  private clock: FriendClock | null = null;
  /** Our clock in milliseconds, even from step to step: the real one jumps about between steps. */
  private now = performance.now();
  private heardAt = performance.now();
  private steps = 0;

  constructor(
    private readonly world: World,
    scene: Scene,
    private readonly save: GameSave,
    private readonly link: PeerLink,
    /** True if this is our own world, and the friend is the guest. */
    private readonly hosts: boolean,
    friend: string,
  ) {
    this.body = new FriendBody(scene, friend);
    for (const mesh of this.body.meshes) {
      world.dayNight.sunAndMoon.addShadowCaster(mesh);
      world.godRays.excludeFromOcclusion(mesh);
    }
    world.godRays.excludeFromOcclusion(this.body.tagMesh);
    Object.assign(friendPlace, { isHere: false, name: friend });
    if (!hosts) return;
    this.deeds = new SharedDeeds(world);
    this.tell(describeWorld(world, this.running));
    this.tellDeeds();
  }

  /** Every step of play. */
  update(seconds: number): void {
    const step = seconds * 1000;
    const gap = performance.now() - this.now;
    this.now += Math.abs(gap) > JUMPS_AT ? gap : step + (gap - step) * EASES;
    this.steps += 1;
    if (this.steps % MOVES_EVERY === 0) this.sendPlace();
    if (this.steps % DEEDS_EVERY === 0) this.tellDeeds();
    if (!this.track.show(this.now, this.shown)) return;
    this.body.update(seconds, this.shown, this.world.eye, daylightOn(this.world));
  }

  /** Every drawn frame of play. */
  present(progress: number): void {
    this.body.present(progress, this.world.player.controller.camera.position);
  }

  /** Every real second, and also behind the menu, where no step runs. */
  beat(): void {
    if (performance.now() - this.heardAt > SILENT_FOR) return this.link.end();
    // The steps send it while playing, but none run behind the menu or in a hidden tab.
    this.sendPlace();
    if (!this.hosts) return;
    this.tell({ type: "time", hours: this.world.dayNight.totalHours, running: this.running });
    this.tellDeeds();
  }

  moved(text: string): void {
    const moment = readMoment(text);
    if (!moment) return;
    this.heardAt = performance.now();
    this.track.add(moment, this.heardAt);
    const { x, z, yaw } = moment;
    Object.assign(friendPlace, { isHere: true, x, z, yaw });
  }

  told(text: string): void {
    const message = readMessage(text);
    if (!message) return;
    this.heardAt = performance.now();
    if (message.type === "bye") return this.link.end();
    if (this.hosts) {
      // The hour and the weather are the host's: a guest cannot move them.
      if (["enter", "time", "weather"].includes(message.type)) return;
    } else if (message.type === "enter") {
      if (!this.clock) this.enter(message);
      return;
    } else if (message.type === "time") {
      this.clock?.tell(message.hours, message.running);
      return;
    }
    if (!this.deeds) return;
    // What was done here first, or taking theirs over would hide it.
    this.tellDeeds();
    this.deeds.apply(message);
  }

  dispose(): void {
    for (const mesh of [...this.body.meshes, this.body.tagMesh]) {
      this.world.dayNight.sunAndMoon.removeShadowCaster(mesh);
      this.world.godRays.forgetExcluded(mesh);
    }
    this.body.dispose();
    friendPlace.isHere = false;
  }

  private get running(): boolean {
    return !readPaused() && !readSettings().clockFrozen;
  }

  /** Our own world is written down as it is now, and never again: from here on this is the friend's. */
  private enter(message: Extract<FriendMessage, { type: "enter" }>): void {
    void this.save.keep();
    this.save.stop();
    this.clock = enterWorld(this.world, message);
    this.deeds = new SharedDeeds(this.world);
  }

  private tellDeeds(): void {
    for (const message of this.deeds?.changes() ?? []) {
      if (this.hosts || message.type !== "weather") this.tell(message);
    }
  }

  private tell(message: FriendMessage): void {
    this.link.tell(JSON.stringify(message));
  }

  private sendPlace(): void {
    const { controller } = this.world.player;
    const { position } = controller.bean;
    const { rotation } = controller.camera;
    this.link.sendMove(
      writeMoment({
        at: performance.now(),
        ...{ x: position.x, y: position.y, z: position.z },
        // Turned round and round, a heading grows without end; it is sent within one turn.
        yaw: Math.atan2(Math.sin(rotation.y), Math.cos(rotation.y)),
        pitch: rotation.x,
        way: controller.isFlying ? "fly" : controller.isSwimming ? "swim" : "walk",
        paused: readPaused(),
      }),
    );
  }
}
