import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { ModelQuality } from "../../settings/gameSettings";
import { EVERGREEN, leafColourAt } from "../seasons/leafColours";
import type { SeasonLook } from "../seasons/seasonLook";
import type { Terrain } from "../terrain/Terrain";
import type { ShadowRegistry } from "../trees/ShadowRegistry";
import type { TreeWind } from "../trees/TreeWind";
import type { TreeSpeciesName } from "../trees/treeSpecies";
import type { FarLook } from "./farTreeMaterial";
import { FarTrees } from "./FarTrees";
import { BARK_SEEN, ForestBarks } from "./forestBarks";
import { ForestGround } from "./ForestGround";
import { forestLeafMaterials, type ForestLeaves } from "./forestLeafMaterials";
import { loadForestModels, type TreeModel } from "./forestModels";
import { ForestPlots, type Plot } from "./ForestPlots";
import { FOREST_SHAPES } from "./forestShapes";
import { leavesLeft } from "./leafSheet";
import { NearTrees } from "./NearTrees";
import { SPANS } from "./pictureSpans";
import type { ForestTree } from "./plantPlot";
import type { Standing } from "./roomForTree";
import { TreeShadows } from "./TreeShadows";
import { SHADOW_RANGE, treeReach } from "./treeTiers";
import { TrunkBlocks } from "./TrunkBlocks";

/** Metres the eye goes before the trees round it are gathered again, and how much further than any is drawn they are. */
const MOVED = 6;
const SPARE = 8;
/** Leaves let light through, which no material here does: they are made this much lighter instead. */
const LEAF_LIGHT = 1.35;
/** Metres: more than half the thickest trunk there is. */
const WIDEST_TRUNK = 1.2;

/** A forest tree near the player, as the falling leaves and the rustle know trees. */
export type NearbyTree = {
  readonly centreX: number;
  readonly centreZ: number;
  readonly baseY: number;
  readonly species: TreeSpeciesName;
};

/** What the forests draw with, once their models have arrived. */
type Drawn = {
  readonly near: NearTrees;
  readonly far: FarTrees;
  readonly shadows: TreeShadows;
};

/** What the forests need from the rest of the world. */
export type ForestNeeds = {
  readonly terrain: Terrain;
  readonly stones: readonly Standing[];
  readonly shadows: ShadowRegistry;
  readonly wind: TreeWind;
  /** Told of every mesh made, to keep it out of the passes that have no use for it. */
  readonly made: (meshes: readonly Mesh[]) => void;
};

/**
 * Every tree there is: the forests, light, medium and deep, over the whole
 * world, with open grass between them (`woodShare`), and the trees round the
 * village (`villageTrees`).
 *
 * Which trees there are is a function of the place, planted a plot at a time
 * round the player and never stored. How one is drawn goes by its distance:
 * a mesh in two levels of detail (`NearTrees`), then a picture of itself
 * (`FarTrees`). The nearest trunks are solid (`TrunkBlocks`).
 */
export class Forest {
  /** Settles when the trees' models have arrived and can be drawn. */
  readonly ready: Promise<void>;
  /** The trees round the player, for whatever listens or falls near them. The same list always, refilled. */
  readonly nearby: NearbyTree[] = [];
  private readonly plots: ForestPlots;
  private readonly trunks: TrunkBlocks;
  private readonly pages = new Map<Plot, number[]>();
  private readonly planted = new Set<Plot>();
  private readonly look: FarLook;
  private readonly leaves: ForestLeaves;
  private readonly barks: ForestBarks;
  /** How much of its leaves each shape has on, and how many of its twigs are drawn for it. */
  private readonly shares = FOREST_SHAPES.map(() => 1);
  private readonly twigs = FOREST_SHAPES.map(() => 1);
  private readonly colour = new Color3();
  private drawn: Drawn | null = null;
  private round: readonly ForestTree[] = [];
  private gatheredAt = { x: Infinity, z: 0 };
  private reach = treeReach("high");
  private shadowRange = SHADOW_RANGE;

  constructor(
    private readonly scene: Scene,
    needs: ForestNeeds,
  ) {
    this.plots = new ForestPlots(new ForestGround(needs.terrain, needs.stones), {
      planted: (plot) => this.show(plot),
      cleared: (plot) => this.hide(plot),
    });
    this.trunks = new TrunkBlocks(scene);
    this.leaves = forestLeafMaterials(scene, needs.wind);
    this.barks = new ForestBarks(scene, needs.wind);
    this.look = {
      leaf: FOREST_SHAPES.flatMap(() => [0, 0, 0, 1]),
      bark: FOREST_SHAPES.flatMap(({ wears }, at) => [...BARK_SEEN[wears].asArray(), SPANS[at]!]),
      range: [...this.reach.picture],
    };
    this.ready = loadForestModels().then((models) => this.draw(scene, needs, models));
  }

  /** Every step. `eye` is the player's; `sees` how far the ground is drawn. */
  update(eye: Vector3, sees: number): void {
    this.plots.update(eye, sees);
    this.gather(eye);
    this.trunks.update(eye, this.round);
    this.drawn?.shadows.update(eye, this.round);
  }

  /** Everything round a point at once, before it is seen. */
  prime(eye: Vector3, sees: number): void {
    this.plots.prime(eye, sees);
    this.update(eye, sees);
  }

  /** Once per drawn frame, after the camera has been placed. */
  present(): void {
    const camera = this.scene.activeCameras?.[0] ?? this.scene.activeCamera;
    if (camera) this.drawn?.near.present(camera, this.treesSeenBy, this.reach);
  }

  /** Where the year stands: the leaves' colours, and how many are on. */
  setSeason(look: SeasonLook): void {
    FOREST_SHAPES.forEach(({ wears }, shape) => {
      const crown = this.leaves.bySpecies[wears];
      leafColourAt(wears, look, this.colour);
      this.colour.scaleInPlace(LEAF_LIGHT).toArray(this.look.leaf, shape * 4);
      crown.material.diffuseColor.copyFrom(this.colour);
      const share = EVERGREEN[wears] ? 1 : look.leaves;
      const { twigs, cutOff, on } = leavesLeft(share);
      crown.look.cutOff = cutOff;
      crown.look.on = on;
      this.look.leaf[shape * 4 + 3] = share;
      this.shares[shape] = share;
      this.twigs[shape] = twigs;
    });
    this.drawn?.near.setTwigShares(this.twigs);
    this.drawn?.shadows.setLeafShares(this.shares);
  }

  setQuality(quality: ModelQuality): void {
    this.reach = treeReach(quality);
    [this.look.range[0], this.look.range[1]] = this.reach.picture;
    this.barks.setRough(quality !== "low");
    this.changed();
  }

  setShadowRange(metres: number): void {
    this.shadowRange = metres;
    this.drawn?.shadows.setRange(metres);
  }

  /** Whether a trunk stands within so many metres of a place near the player. */
  trunkWithin(x: number, z: number, metres: number): boolean {
    return this.round.some(
      (tree) => !FOREST_SHAPES[tree.shape]!.bush && Math.hypot(tree.x - x, tree.z - z) < metres,
    );
  }

  /** Moves something this wide out of any trunk it has walked into, straight away from the trunk's middle. */
  readonly keepOffTrunks = (at: { x: number; z: number }, radius: number): void => {
    for (const tree of this.plots.treesAround(at, radius + WIDEST_TRUNK)) {
      const { bush, trunkRadius } = FOREST_SHAPES[tree.shape]!;
      const [awayX, awayZ] = [at.x - tree.x, at.z - tree.z];
      const away = Math.hypot(awayX, awayZ);
      const room = trunkRadius * tree.size + radius;
      if (bush || away >= room || away === 0) continue;
      at.x = tree.x + (awayX / away) * room;
      at.z = tree.z + (awayZ / away) * room;
    }
  };

  /** While loading: every mesh drawn once, so that none waits for its shader in play. */
  drawForLoading(on: boolean): void {
    this.drawn?.near.drawForLoading(on);
    this.drawn?.shadows.drawForLoading(on);
  }

  private draw(scene: Scene, needs: ForestNeeds, models: readonly TreeModel[]): void {
    const { bySpecies, forShadows } = this.leaves;
    const near = new NearTrees(
      scene,
      models,
      (species, tier) => this.barks.of(species, tier),
      (species) => bySpecies[species].material,
    );
    const far = new FarTrees(scene, this.look);
    const shadows = new TreeShadows(scene, models, forShadows, needs.shadows);
    needs.made([...near.meshes, far.mesh]);
    this.drawn = { near, far, shadows };
    shadows.setRange(this.shadowRange);
    near.setTwigShares(this.twigs);
    shadows.setLeafShares(this.shares);
    for (const plot of this.planted) this.show(plot);
  }

  private show(plot: Plot): void {
    this.planted.add(plot);
    const tall = plot.trees.filter((tree) => !FOREST_SHAPES[tree.shape]!.bush);
    if (this.drawn) this.pages.set(plot, this.drawn.far.add(tall));
    this.changed();
  }

  private hide(plot: Plot): void {
    this.planted.delete(plot);
    this.drawn?.far.remove(this.pages.get(plot) ?? []);
    this.pages.delete(plot);
    this.changed();
  }

  /** The trees near the eye may not be the ones gathered last. */
  private changed(): void {
    this.gatheredAt.x = Infinity;
  }

  private gather(eye: Vector3): void {
    if (Math.hypot(eye.x - this.gatheredAt.x, eye.z - this.gatheredAt.z) < MOVED) return;
    this.gatheredAt = { x: eye.x, z: eye.z };
    this.round = this.plots.treesAround(eye, this.reach.mid + SPARE);
    this.nearby.length = 0;
    for (const { x, y, z, shape } of this.round) {
      const { bush, wears } = FOREST_SHAPES[shape]!;
      if (!bush) this.nearby.push({ centreX: x, centreZ: z, baseY: y, species: wears });
    }
    this.trunks.layAgain();
    this.drawn?.shadows.chooseAgain();
    this.drawn?.near.chooseAgain();
  }

  /** The fly camera leaves the player behind, and sees the trees near itself. */
  private readonly treesSeenBy = (eye: Vector3): readonly ForestTree[] => {
    const { x, z } = this.gatheredAt;
    if (Math.hypot(eye.x - x, eye.z - z) < SPARE) return this.round;
    return this.plots.treesAround(eye, this.reach.mid + SPARE);
  };
}
