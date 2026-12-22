import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { HeightGrid } from "../HeightGrid";
import { createRiverWater } from "./createRiverWater";
import { createSpringMouth } from "./createSpringMouth";
import type { PlannedRiver } from "./plannedRiver";
import { createRiverMaterials } from "./riverMaterials";
import { placeBridges, type BridgePlace } from "./placeBridges";

/**
 * Every river on the island that can be seen or stood on: the water in the
 * channels, the rock arches the springs come out of, and the bridges.
 *
 * The rivers themselves are decided in `planLand`, and their hills and
 * channels are part of the ground (`shapeGround`): a tile of ground is built
 * already cut. So by the time these are built the ground is finished, and
 * nothing here can float over unbroken meadow.
 */
export class Rivers {
  readonly waterMeshes: Mesh[] = [];
  readonly bridges: Mesh[] = [];
  /** The rock arches the rivers come out of, and the darkness behind them. */
  readonly springs: Mesh[] = [];
  /** Where each bridge stands and which way its river runs: what a road aims for. */
  readonly crossings: BridgePlace[] = [];

  constructor(scene: Scene, grid: HeightGrid, planned: readonly PlannedRiver[]) {
    const materials = createRiverMaterials(scene);
    for (const { course, points: river, profile } of planned) {
      const water = createRiverWater(
        scene,
        `${course.name}-water`,
        river,
        profile,
        grid,
        materials.water,
      );
      if (water) {
        // Before the sea (0.5), which would otherwise be drawn first and show through.
        water.alphaIndex = 0.4;
        this.waterMeshes.push(water);
      }

      const mouth = profile.mouth;
      const level = profile.surface[mouth] ?? 0;
      const opening = {
        surface: level,
        bed: level - (profile.depth[mouth] ?? 0),
        halfWidth: profile.halfWidth[mouth] ?? 0,
      };
      this.springs.push(
        ...createSpringMouth(
          scene,
          `${course.name}-spring`,
          river[mouth]!,
          opening,
          grid,
          materials.rock,
          materials.darkness,
        ),
      );

      const built = placeBridges(scene, course, river, profile, grid, materials.timber);
      this.bridges.push(...built.bridges);
      this.crossings.push(...built.places);
    }
  }

  dispose(): void {
    for (const mesh of [...this.waterMeshes, ...this.bridges, ...this.springs]) mesh.dispose();
  }
}
