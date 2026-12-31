import type { Scene } from "@babylonjs/core/scene";
import { friendPlace } from "../online/friendPlace";
import { readMiniMapCanvas, readWorldMap } from "../ui/bridge";
import type { WorldMapPicture } from "../world/map/paintWorldMap";
import { drawMapPiece } from "./drawMapPiece";

/** Metres from you to the edge of the map; while `T` is held, or high in the air, `WIDER` times that. */
const REACH = 150;
const WIDER = 3;
/** A bigger world's map has fewer pixels to the metre: at least this many are shown each way. */
const FEWEST_PIXELS = 65;
/** Metres, radians and shares under which nothing you could see has changed. */
const LEAST_MOVE = 0.3;
const LEAST_TURN = 0.01;

/**
 * The 2D mini-map: the piece of the painted world map (`M`) round the player, north up
 * as it is there. Nothing of the world is drawn for it. It is one copy from one canvas
 * to another, and only when the player has moved or turned.
 */
export class FlatMap {
  /** Off while the 3D mini-map or the fly camera is out. */
  shown = false;
  /** Milliseconds between repaints. */
  wait = 0;
  private readonly you = { x: 0, z: 0, yaw: 0 };
  /** 0 to 1: how far the map has widened. */
  private wide = 0;
  private lastPainted = -Infinity;
  /** What is on the canvas now: which canvas, from which map, seen from where. */
  private painted: readonly unknown[] = [];

  constructor(scene: Scene) {
    scene.onBeforeRenderObservable.add(() => this.repaint());
  }

  /** Every step. */
  follow(x: number, z: number, yaw: number, wide: number): void {
    Object.assign(this.you, { x, z, yaw });
    this.wide = wide;
  }

  /** The 3D map paints the same canvas, so what was painted here last no longer counts. */
  forget(): void {
    this.painted = [];
  }

  private repaint(): void {
    const now = performance.now();
    const canvas = readMiniMapCanvas();
    if (!this.shown || !canvas || now - this.lastPainted < this.wait) return;
    const { x, z, yaw } = this.you;
    const map = readWorldMap();
    const place = [x / LEAST_MOVE, z / LEAST_MOVE, yaw / LEAST_TURN, this.wide / LEAST_TURN];
    if (friendPlace.isHere) {
      const { x: friendX, z: friendZ, yaw: friendYaw } = friendPlace;
      place.push(friendX / LEAST_MOVE, friendZ / LEAST_MOVE, friendYaw / LEAST_TURN);
    }
    const wanted = [canvas, map, ...place.map(Math.round)];
    const { painted } = this;
    const isSame = wanted.length === painted.length;
    if (isSame && wanted.every((part, index) => part === painted[index])) return;

    this.painted = wanted;
    this.lastPainted = now;
    drawMapPiece(canvas, map, this.you, this.reachOn(map), friendPlace);
  }

  private reachOn(map: WorldMapPicture | null): number {
    const perPixel = map ? (map.halfExtent * 2) / map.canvas.width : 1;
    return Math.max(REACH, FEWEST_PIXELS * perPixel) * (1 + (WIDER - 1) * this.wide);
  }
}
