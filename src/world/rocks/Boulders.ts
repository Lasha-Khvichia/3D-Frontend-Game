import type { Material } from "@babylonjs/core/Materials/material";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { GrassBlockerGrid } from "../GrassBlockerGrid";
import type { GrassBlocker } from "../grassBlockers";
import type { Meadow } from "../Meadow";
import type { Ground } from "../terrain/Ground";
import type { HeightGrid } from "../terrain/HeightGrid";
import { scatterBoulders } from "./boulderLayout";
import { Rock } from "./Rock";
import { rockGrassBlocker } from "./rockGrassBlocker";
import { createRockMaterial } from "./rockMaterial";
import type { RockShape } from "./rockShape";
import { StoneTiles } from "./StoneTiles";

/**
 * Stones are built this close and no further. A metre-high stone 250 m off is
 * a few pixels in the haze; building the island's four hundred for the view
 * cost four hundred draw calls to add those few pixels.
 */
const STONE_RANGE = 250;
/** Taken down only this much further out, so a stone on the line is not rebuilt at every sway. */
const DROP_SLACK = 30;
/** A stone takes about 0.15 ms to build. Eight a step keeps far ahead of the fastest travel. */
const BUILDS_PER_STEP = 8;
/**
 * A stone's grass outline takes a third of a millisecond, up to one for the
 * biggest; a tile gives forty. One a step still finishes a tile in under a
 * second, long before the player is near it.
 */
const OUTLINES_PER_STEP = 1;

/** Whatever keeps stones out of the god-ray pass, told as they come and go. */
export type OcclusionSkips = {
  excludeFromOcclusion(mesh: AbstractMesh): void;
  forgetExcluded(mesh: AbstractMesh): void;
};

/**
 * Every loose stone on the island, built only near the player.
 *
 * A stone never moves and remembers nothing, so it can be thrown away when
 * the player leaves and grown again, identical, from its shape when they come
 * back. Today's island's shapes are all known from the start; a bigger
 * world's land past it gets its stones a tile at a time (`StoneTiles`), as
 * the player nears each. Only the meshes come and go.
 */
export class Boulders {
  private readonly shapes: RockShape[];
  private readonly built = new Map<RockShape, Rock>();
  private readonly material: Material;
  private readonly tiles: StoneTiles | null;
  /** Stones a tile has given, waiting for their grass outline before they can be built. */
  private readonly waiting: RockShape[] = [];
  private grass: { readonly blockers: GrassBlockerGrid; readonly meadow: Meadow } | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly ground: Ground,
    private readonly occlusion: OcclusionSkips,
    grid: HeightGrid,
  ) {
    this.material = createRockMaterial(scene);
    this.shapes = scatterBoulders(ground);
    this.tiles = grid.plan.painted
      ? new StoneTiles(grid, ground, (stones) => this.waiting.push(...stones))
      : null;
  }

  /** From now on, every stone a tile gives keeps the grass off as well. */
  keepGrassOff(blockers: GrassBlockerGrid, meadow: Meadow): void {
    this.grass = { blockers, meadow };
  }

  /** Every stone known from the start: the forests are planted round them. */
  get known(): readonly RockShape[] {
    return this.shapes;
  }

  /** Where grass must not grow — every stone's, built or not. */
  get grassBlockers(): GrassBlocker[] {
    return this.shapes.map(rockGrassBlocker);
  }

  /** How many stones are built right now. */
  get builtCount(): number {
    return this.built.size;
  }

  /** Everything round a point at once: its tiles' stones, their outlines and their meshes. */
  prime(eye: Vector3, renderDistance: number): void {
    this.tiles?.prime(eye, Math.min(STONE_RANGE, renderDistance));
    this.settle(Infinity);
    this.update(eye, renderDistance, Infinity);
  }

  /** Takes down stones left behind and builds the nearest missing ones. */
  update(eye: Vector3, renderDistance: number, most = BUILDS_PER_STEP): void {
    const reach = Math.min(STONE_RANGE, renderDistance);
    // A step that worked on a tile has spent its time.
    if (!this.tiles?.update(eye, reach)) this.settle(OUTLINES_PER_STEP);
    const missing: { shape: RockShape; distance: number }[] = [];
    for (const shape of this.shapes) {
      const distance = Math.hypot(shape.x - eye.x, shape.z - eye.z);
      const rock = this.built.get(shape);
      if (rock && distance > reach + DROP_SLACK) this.takeDown(shape, rock);
      else if (!rock && distance < reach) missing.push({ shape, distance });
    }
    missing.sort((a, b) => a.distance - b.distance);
    for (const { shape } of missing.slice(0, most)) this.build(shape);
  }

  dispose(): void {
    for (const [shape, rock] of this.built) this.takeDown(shape, rock);
  }

  /** Gives waiting stones their grass outline, and lets them be built. */
  private settle(most: number): void {
    for (const stone of this.waiting.splice(0, most)) {
      if (this.grass) {
        const blocker = rockGrassBlocker(stone);
        this.grass.blockers.add(blocker);
        // Only the blades round this stone, never all two hundred thousand.
        const { minX, minZ, maxX, maxZ } = blocker.bounds;
        this.grass.meadow.refreshArea(minX, minZ, maxX, maxZ);
      }
      this.shapes.push(stone);
    }
  }

  private build(shape: RockShape): void {
    const rock = new Rock(shape, this.scene, this.material, this.ground);
    // Too low to cut a shaft of sun anyone would notice.
    this.occlusion.excludeFromOcclusion(rock.mesh);
    this.built.set(shape, rock);
  }

  private takeDown(shape: RockShape, rock: Rock): void {
    this.occlusion.forgetExcluded(rock.mesh);
    rock.dispose();
    this.built.delete(shape);
  }
}
