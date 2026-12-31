import type { Footprint } from "../../footprint";
import type { House } from "../../houses/buildHouse";
import { WALL_THICKNESS } from "../../houses/houseBlueprint";

/** Metres a square of the grid is wide: fine enough to find a doorway. */
const SQUARE = 0.25;
/** Metres kept between the middle of a walker and anything solid. */
const CLEAR = 0.34;
/** Within this many metres of something solid a step costs more, so that paths keep off walls. */
const SHY = 0.8;

export type RoundThing = { readonly x: number; readonly z: number; readonly radius: number };

/**
 * Where a person can walk in a settlement: a grid of squares, each free or not,
 * and how much each dislikes being walked on.
 *
 * A house is its four walls with the doorway left out, so its floor can be
 * walked on and its door is the only way in. Everything is grown by half a body,
 * so a path is a line and nobody's shoulder goes through a corner.
 */
export class WalkGrid {
  readonly columns: number;
  readonly rows: number;
  /** 0 cannot be walked; 1 and more is the price of a metre there. */
  readonly price: Float32Array;

  constructor(
    readonly area: Footprint,
    houses: readonly House[],
    round: readonly RoundThing[],
    boxes: readonly Footprint[],
  ) {
    this.columns = Math.ceil((area.maxX - area.minX) / SQUARE);
    this.rows = Math.ceil((area.maxZ - area.minZ) / SQUARE);
    this.price = new Float32Array(this.columns * this.rows).fill(1);
    for (const wall of [...houses.flatMap(wallsOf), ...boxes]) {
      const middleX = (wall.minX + wall.maxX) / 2;
      const middleZ = (wall.minZ + wall.maxZ) / 2;
      const [halfX, halfZ] = [(wall.maxX - wall.minX) / 2, (wall.maxZ - wall.minZ) / 2];
      this.keepOff(wall, (x, z) => {
        const outX = Math.max(0, Math.abs(x - middleX) - halfX);
        return Math.hypot(outX, Math.max(0, Math.abs(z - middleZ) - halfZ));
      });
    }
    for (const { x, z, radius } of round) {
      const bounds = { minX: x - radius, maxX: x + radius, minZ: z - radius, maxZ: z + radius };
      this.keepOff(bounds, (px, pz) => Math.hypot(px - x, pz - z) - radius);
    }
  }

  squareAt(x: number, z: number): number {
    const column = Math.floor((x - this.area.minX) / SQUARE);
    const row = Math.floor((z - this.area.minZ) / SQUARE);
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rows) return -1;
    return row * this.columns + column;
  }

  middleOf(square: number): { x: number; z: number } {
    const column = square % this.columns;
    const row = Math.floor(square / this.columns);
    return {
      x: this.area.minX + (column + 0.5) * SQUARE,
      z: this.area.minZ + (row + 0.5) * SQUARE,
    };
  }

  /** The nearest square to a point that can be walked: a place by a wall may lie just too close to it. */
  nearestFree(x: number, z: number): number {
    for (let ring = 0; ring < 8; ring += 1) {
      for (let dz = -ring; dz <= ring; dz += 1) {
        for (let dx = -ring; dx <= ring; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
          const square = this.squareAt(x + dx * SQUARE, z + dz * SQUARE);
          if (square >= 0 && this.price[square]! > 0) return square;
        }
      }
    }
    return -1;
  }

  /** Whether a straight walk between two points touches nothing, and costs no more than open ground. */
  isOpen(fromX: number, fromZ: number, toX: number, toZ: number): boolean {
    const long = Math.hypot(toX - fromX, toZ - fromZ);
    const steps = Math.ceil(long / (SQUARE / 2));
    for (let step = 0; step <= steps; step += 1) {
      const t = steps === 0 ? 0 : step / steps;
      const square = this.squareAt(fromX + (toX - fromX) * t, fromZ + (toZ - fromZ) * t);
      if (square < 0 || this.price[square]! <= 0) return false;
    }
    return true;
  }

  private keepOff(bounds: Footprint, awayFrom: (x: number, z: number) => number): void {
    const reach = CLEAR + SHY;
    const first = Math.max(0, Math.floor((bounds.minX - reach - this.area.minX) / SQUARE));
    const last = Math.min(
      this.columns - 1,
      Math.ceil((bounds.maxX + reach - this.area.minX) / SQUARE),
    );
    const low = Math.max(0, Math.floor((bounds.minZ - reach - this.area.minZ) / SQUARE));
    const high = Math.min(
      this.rows - 1,
      Math.ceil((bounds.maxZ + reach - this.area.minZ) / SQUARE),
    );
    for (let row = low; row <= high; row += 1) {
      for (let column = first; column <= last; column += 1) {
        const square = row * this.columns + column;
        const { x, z } = this.middleOf(square);
        const away = awayFrom(x, z);
        if (away < CLEAR) this.price[square] = 0;
        else if (away < reach && this.price[square]! > 0) {
          const near = 1 + 1.6 * (1 - (away - CLEAR) / SHY);
          this.price[square] = Math.max(this.price[square]!, near);
        }
      }
    }
  }
}

/** The ground inside a house's walls and under them. Its `footprint` is a little more: no grass grows there. */
export function outsideOf({ blueprint, centreX, centreZ }: House): Footprint {
  const [halfX, halfZ] = [blueprint.width / 2, blueprint.depth / 2];
  return {
    ...{ minX: centreX - halfX, maxX: centreX + halfX },
    ...{ minZ: centreZ - halfZ, maxZ: centreZ + halfZ },
  };
}

/** A house's walls as boxes on the ground, with a gap where its door is. */
function wallsOf(house: House): Footprint[] {
  const { minX, maxX, minZ, maxZ } = outsideOf(house);
  const { openings } = house;
  const walls: Footprint[] = [
    { minX, maxX, minZ, maxZ: minZ + WALL_THICKNESS },
    { minX, maxX, minZ: maxZ - WALL_THICKNESS, maxZ },
    { minX, maxX: minX + WALL_THICKNESS, minZ, maxZ },
    { minX: maxX - WALL_THICKNESS, maxX, minZ, maxZ },
  ];
  for (const { kind, centre, along, width } of openings) {
    if (kind !== "door") continue;
    const own = walls.findIndex(
      (wall) =>
        centre.x >= wall.minX &&
        centre.x <= wall.maxX &&
        centre.z >= wall.minZ &&
        centre.z <= wall.maxZ,
    );
    const wall = walls[own];
    if (!wall) continue;
    const [halfX, halfZ] = [Math.abs(along.x) * (width / 2), Math.abs(along.z) * (width / 2)];
    const sides: Footprint[] =
      halfX > 0
        ? [
            { ...wall, maxX: centre.x - halfX },
            { ...wall, minX: centre.x + halfX },
          ]
        : [
            { ...wall, maxZ: centre.z - halfZ },
            { ...wall, minZ: centre.z + halfZ },
          ];
    walls.splice(own, 1, ...sides);
  }
  return walls;
}
