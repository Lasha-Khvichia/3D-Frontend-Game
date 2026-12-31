import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { createMiniMapCamera } from "./createMiniMapCamera";
import { FlatMap } from "./FlatMap";
import { MiniMapPicture } from "./MiniMapPicture";
import { blendPose, createPose, POSE_TRANSITION_SECONDS } from "./miniMapPoses";
import { friendPlace } from "../online/friendPlace";
import { drawMiniMapDecor, type MiniMapDecor } from "./drawMiniMapDecor";
import { readMiniMapCanvas } from "../ui/bridge";
import type { SunAndMoon } from "../world/SunAndMoon";

export { MINI_MAP_SIZE_CSS } from "./miniMapCorner";

/** Milliseconds between redraws, 20 a second; and with the menu's Slower mini-map, 8 a second. */
const REDRAW_MS = 50;
const SLOWER_REDRAW_MS = 125;
/** Metres of air under a flier at which the map goes overhead by itself, and at which it comes back. */
const OVERHEAD_ABOVE = 15;
const OVERHEAD_UNTIL = 10;
/** Metres the camera may be under the player: its box reaches 100 m behind it, so it still draws them. */
const LOWEST = -90;

/**
 * A second camera that follows the player, its picture laid into the bottom
 * left corner 20 times a second (`MiniMapPicture`), with a small 2D canvas on
 * top carrying the frame, compass letters and sky markers. The canvas is
 * repainted with each new picture, so the two always agree.
 *
 * It has two poses. By default it sits over your shoulder looking at your back,
 * which reads as a 3D map. Holding the key slides it overhead into a flat map,
 * higher and wider. Releasing slides it back. High in the air it goes overhead
 * without the key: over the shoulder it would show the country far ahead, and
 * from high enough nothing at all.
 *
 * Either way the camera's yaw is your yaw, so the map is always player-up.
 *
 * The menu can put the 2D map in its place (`FlatMap`): a piece of the painted world map,
 * for which nothing of the world is drawn.
 */
export class MiniMap {
  readonly camera: TargetCamera;

  private readonly picture: MiniMapPicture;
  private readonly flatMap: FlatMap;
  private shown = true;
  private flat = false;
  private readonly pose = createPose();
  private blend = 0;
  private high = false;
  private readonly decor: MiniMapDecor = {
    playerYaw: 0,
    sunBearing: 0,
    moonBearing: 0,
    sunUp: false,
    moonUp: false,
    overheadBlend: 0,
    groundSquash: 1,
    friendBearing: null,
  };

  constructor(scene: Scene) {
    this.camera = createMiniMapCamera(scene);
    this.picture = new MiniMapPicture(scene, this.camera);
    this.picture.onRedraw = () => drawMiniMapDecor(readMiniMapCanvas(), this.decor);
    this.flatMap = new FlatMap(scene);
    this.setSlower(false);
  }

  /** The fly camera (`C`) has no mini-map. */
  setShown(shown: boolean): void {
    this.shown = shown;
    this.showOne();
  }

  /** The menu: the painted 2D map, or the world drawn small in 3D. */
  setFlat(flat: boolean): void {
    this.flat = flat;
    this.showOne();
  }

  /** True while the 2D map is chosen: it needs the painted world map. */
  get isFlat(): boolean {
    return this.flat;
  }

  /** The menu: redrawn less often. */
  setSlower(on: boolean): void {
    this.picture.wait = on ? SLOWER_REDRAW_MS : REDRAW_MS;
    this.flatMap.wait = this.picture.wait;
  }

  /** For the loading frames: see `MiniMapPicture.drawEverything`. */
  drawEverything(on: boolean): void {
    this.picture.drawEverything(on);
  }

  dispose(): void {}

  private showOne(): void {
    this.picture.setShown(this.shown && !this.flat);
    this.flatMap.shown = this.shown && this.flat;
    if (!this.flat) this.flatMap.forget();
  }

  /** 0 over the shoulder, 1 straight overhead. */
  get overheadBlend(): number {
    return this.blend;
  }

  /** `aloft` is the metres of air under a player who is flying, 0 for one who is not. */
  update(
    seconds: number,
    player: TransformNode,
    wantsOverhead: boolean,
    sky: SunAndMoon,
    aloft: number,
  ): void {
    this.high = aloft > (this.high ? OVERHEAD_UNTIL : OVERHEAD_ABOVE);
    this.advanceBlend(seconds, wantsOverhead || this.high);
    const pitch = this.placeCamera(player, aloft);
    this.flatMap.follow(player.position.x, player.position.z, player.rotation.y, this.blend);
    this.updateDecor(player.rotation.y, pitch, sky);
    const { x, z } = player.position;
    const friend = friendPlace;
    this.decor.friendBearing = friend.isHere ? Math.atan2(friend.x - x, friend.z - z) : null;
  }

  /** Runs on the fixed step, so the slide takes the same time at any frame rate. */
  private advanceBlend(seconds: number, wantsOverhead: boolean): void {
    const step = seconds / POSE_TRANSITION_SECONDS;
    const target = wantsOverhead ? 1 : 0;
    if (this.blend < target) this.blend = Math.min(target, this.blend + step);
    else if (this.blend > target) this.blend = Math.max(target, this.blend - step);
  }

  /**
   * The camera sits behind the player along their heading. Setting its yaw to
   * theirs keeps it behind them and, once overhead, makes the map player-up:
   * a camera pitched straight down has its local up lying along its heading.
   *
   * Overhead it keeps its height over the ground, not over a flier. The picture
   * is the same from any height, but the haze is not: from 200 m up a storm
   * left the map black.
   */
  private placeCamera(player: TransformNode, aloft: number): number {
    const pitch = blendPose(this.blend, this.pose);
    const yaw = player.rotation.y;
    const back = this.pose.distanceBack;

    this.camera.position.set(
      player.position.x - Math.sin(yaw) * back,
      player.position.y + Math.max(LOWEST, this.pose.height - aloft * this.blend),
      player.position.z - Math.cos(yaw) * back,
    );
    this.camera.rotation.set(pitch, yaw, 0);

    this.camera.orthoLeft = -this.pose.halfExtent;
    this.camera.orthoRight = this.pose.halfExtent;
    this.camera.orthoTop = this.pose.halfExtent;
    this.camera.orthoBottom = -this.pose.halfExtent;
    return pitch;
  }

  /** Updates what the canvas will show; it is painted when the next picture is ordered. */
  private updateDecor(yaw: number, pitch: number, sky: SunAndMoon): void {
    this.decor.playerYaw = yaw;
    this.decor.sunBearing = sky.sunBearing;
    this.decor.moonBearing = sky.moonBearing;
    this.decor.sunUp = sky.sunHeight > 0;
    this.decor.moonUp = sky.moonHeight > 0;
    this.decor.overheadBlend = this.blend;
    this.decor.groundSquash = Math.sin(pitch);
  }
}
