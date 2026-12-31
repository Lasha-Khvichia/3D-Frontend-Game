import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { GrassBlockerGrid } from "../GrassBlockerGrid";
import type { Meadow } from "../Meadow";
import { rectangleBlocker } from "../grassBlockers";
import { lookAtGround } from "../../player/aim/lookAtGround";
import type { Ground } from "../terrain/Ground";
import { BURIED_UNDER, canTillAt, whyNotTillable } from "./canTillAt";
import { TilledGround } from "./TilledGround";
import { TillTarget } from "./TillTarget";
import {
  cellAt,
  cellXOf,
  cellZOf,
  isTilled,
  keyOf,
  middleOf,
  SOIL_CELL,
  till,
  tilledKeys,
} from "./tilledField";

/** Metres along the ground the hoe reaches: one stride in front of you. */
export const HOE_REACH = 1.5;
/** Half a square: the ground one swing covers. */
const HALF = SOIL_CELL / 2;

/** The square of ground the player is aiming at. */
export type AimedSquare = {
  readonly cellX: number;
  readonly cellZ: number;
  /** Packed, as the broken squares and the crops are. */
  readonly key: number;
  /** Its middle. */
  readonly x: number;
  readonly z: number;
  readonly snow: number;
  readonly tilled: boolean;
};

/**
 * The squares of a field: the one you are aiming at, and the soil on every
 * one already broken.
 *
 * You work the ground you are looking at, not the ground you stand on, and
 * the square is marked first so there is never a guess about which one it
 * will be. What is done to it is decided in `src/game/workTheField.ts`.
 */
export class Farming {
  readonly soil: TilledGround;
  private readonly target: TillTarget;
  private readonly aimed = new Vector3();
  private broken: (at: Vector3) => void = () => {};

  constructor(
    scene: Scene,
    private readonly ground: Ground,
    private readonly grass: Meadow,
    private readonly blockers: GrassBlockerGrid,
  ) {
    this.soil = new TilledGround(scene, ground);
    this.target = new TillTarget(scene);
  }

  /** Tells `listener` whenever a square is broken, and where. */
  onBroken(listener: (at: Vector3) => void): void {
    this.broken = listener;
  }

  /**
   * Lays the soil as it stands, before the first step runs. Squares that came
   * back from a save keep the grass off again, or it grows up through them.
   */
  prime(eye: Vector3): void {
    for (const key of tilledKeys()) this.clearGrass(cellXOf(key), cellZOf(key));
    this.soil.relay(eye);
  }

  /** The square in front of the player, or null when they look at the sky. */
  aim(eye: Vector3, facing: Vector3, snowAt: (x: number, z: number) => number): AimedSquare | null {
    const aim = lookAtGround(eye, facing, this.ground, HOE_REACH, this.aimed);
    if (!aim) return null;
    const cellX = cellAt(aim.x);
    const cellZ = cellAt(aim.z);
    const x = middleOf(cellX);
    const z = middleOf(cellZ);
    const [key, tilled] = [keyOf(cellX, cellZ), isTilled(x, z)];
    return { cellX, cellZ, key, x, z, snow: snowAt(x, z), tilled };
  }

  /** Marks the aimed square, bright where the hand can work it; null marks nothing. */
  mark(square: AimedSquare | null, canWork: boolean): void {
    // Under snow there is no ground to mark.
    if (!square || square.snow > BURIED_UNDER) this.target.clear();
    else this.target.show(this.ground, square.cellX, square.cellZ, canWork);
  }

  /** The hoe on a square: breaks it when pressed. Returns the line to show, or an empty string. */
  hoe(square: AimedSquare, pressed: boolean, eye: Vector3): string {
    const { x, z, snow } = square;
    const canBreak = canTillAt(this.ground, x, z, snow);
    this.mark(square, canBreak);
    if (!canBreak) return whyNotTillable(this.ground, x, z, snow);
    if (pressed) this.breakGround(square, eye);
    return pressed ? "" : "E  break the ground";
  }

  /** Squares somebody else broke, in a game joined to this one. */
  breakSquares(keys: readonly number[], eye: Vector3): void {
    const broken = keys.filter((key) => till(cellXOf(key), cellZOf(key)));
    for (const key of broken) this.clearGrass(cellXOf(key), cellZOf(key));
    if (broken.length > 0) this.soil.relay(eye);
  }

  private breakGround({ cellX, cellZ }: AimedSquare, eye: Vector3): void {
    if (!till(cellX, cellZ)) return;
    this.clearGrass(cellX, cellZ);
    this.soil.relay(eye);
    this.broken(this.aimed);
  }

  private clearGrass(cellX: number, cellZ: number): void {
    const x = middleOf(cellX);
    const z = middleOf(cellZ);
    this.blockers.add(
      rectangleBlocker({ minX: x - HALF, maxX: x + HALF, minZ: z - HALF, maxZ: z + HALF }),
    );
    // Only the blades over this square, never all two hundred thousand.
    this.grass.refreshArea(x - 1, z - 1, x + 1, z + 1);
  }
}
