import { Ray } from "@babylonjs/core/Culling/ray";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";
import { isTilled } from "./farm/tilledField";
import { insideFootprint, type Footprint } from "./footprint";
import type { GrassSoil } from "./GrassField";
import { roadUnderfoot } from "./roads/roadUnderfoot";
import { restingAt } from "./terrain/Ground";
import type { Terrain } from "./terrain/Terrain";
import { terrainSoil } from "./terrain/terrainSoil";
import type { Shelter } from "./weather/precipitation/Shelter";
import { HOLDS_A_PRINT } from "./weather/snow/snowCover";
import type { SnowGround } from "./weather/snow/SnowGround";
import type { WinterGround } from "./weather/snow/WinterGround";
import { wetField } from "./weather/wet/wetField";

export type Surface = "grass" | "dirt" | "sand" | "stone" | "wood" | "snow" | "ice" | "water";

/** What the feet stand on: the surface, whether rain has soaked it, and whether snow is trodden firm. */
export type Underfoot = { surface: Surface; wet: boolean; packed: boolean };

/** Feet this far over the ground, and over the snow on it, stand on something built: a bridge, a stone, a roof. */
const ON_SOMETHING = 0.3;
/** Metres of water that splash rather than squelch. */
const WADING = 0.05;
/** Up to this far above the water the shore is sand, as the terrain paints it. */
const SHORE = 1;
/** Rise per metre past which the ground is bare rock. */
const ROCKY = 0.7;
/** How soaked the ground must be for a step to squelch. */
const SOAKED = 0.5;

/**
 * What the ground under a point is made of, for footsteps: asked only when a
 * foot comes down. Built things are found with one short ray, since only they
 * are meshes to hit; the rest is read from the same numbers that paint and
 * shape the ground — house floors, rivers and their ice, snow, roads, broken
 * soil, slope, shore.
 */
export class GroundSurfaces {
  private readonly soil: GrassSoil;
  private readonly ray = new Ray(new Vector3(), new Vector3(0, -1, 0), 1);
  private readonly slope = { x: 0, z: 0 };
  /** The player's own body is solid too, and nearer to their feet than anything they stand on. */
  private readonly solid = (mesh: AbstractMesh): boolean =>
    mesh.checkCollisions && mesh.isEnabled() && mesh !== this.body;
  private readonly found: Underfoot = { surface: "grass", wet: false, packed: false };

  constructor(
    private readonly scene: Scene,
    private readonly terrain: Terrain,
    private readonly ground: WinterGround,
    private readonly snow: SnowGround,
    private readonly shelter: Shelter,
    private readonly floors: readonly Footprint[],
    private readonly body: AbstractMesh,
  ) {
    this.soil = terrainSoil(terrain);
  }

  /** The surface under feet at this height. One object, rewritten each call. */
  at(x: number, z: number, feet: number): Readonly<Underfoot> {
    const { terrain } = this;
    const height = terrain.heightAt(x, z);
    // Ice is ground over the bed. A dry spell at the sea's edge is only its wash going out.
    const frozen = this.ground.heightAt(x, z) > height;
    this.found.wet = wetField.wet > SOAKED;
    this.found.packed = false;
    if (feet - restingAt(this.ground, x, z) > ON_SOMETHING && !frozen) {
      const built = this.builtUnder(x, z, feet);
      if (built) return this.is(this.snowedOver(x, z, feet) ? "snow" : built);
    }
    if (this.floors.some((floor) => insideFootprint(floor, x, z))) return this.is("wood");
    if (frozen) return this.is("ice");
    if (this.ground.waterDepthAt(x, z) > WADING) return this.is("water");
    if (this.snow.standsAt(x, z) >= HOLDS_A_PRINT) {
      this.found.packed = this.snow.packedAt(x, z);
      return this.is("snow");
    }
    // Before the soil is asked: it says grass would grow here, road or no road.
    const road = roadUnderfoot(x, z);
    if (road) return this.is(road);
    if (isTilled(x, z)) return this.is("dirt");
    terrain.slopeAt(x, z, this.slope);
    if (Math.hypot(this.slope.x, this.slope.z) > ROCKY) return this.is("stone");
    if (height - terrain.waterSurfaceAt(x, z) < SHORE) return this.is("sand");
    return this.is(this.soil.growsAt(x, z) ? "grass" : "dirt");
  }

  /** A stone, a hearth or a wall top is stone; a bridge, a roof, a door or a branch is wood. */
  private builtUnder(x: number, z: number, feet: number): Surface | null {
    this.ray.origin.set(x, feet + ON_SOMETHING, z);
    this.ray.length = ON_SOMETHING * 3;
    const name = this.scene.pickWithRay(this.ray, this.solid)?.pickedMesh?.name;
    if (!name) return null;
    return /stone|rock|hearth|walls/.test(name) ? "stone" : "wood";
  }

  /** Whether snow lies on what is built here: on a roof, a stone or a bridge as on the ground. */
  private snowedOver(x: number, z: number, feet: number): boolean {
    if (this.shelter.covers(x, z, feet + ON_SOMETHING)) return false;
    return this.snow.depthAt(x, z, feet) >= HOLDS_A_PRINT;
  }

  private is(surface: Surface): Readonly<Underfoot> {
    this.found.surface = surface;
    return this.found;
  }
}
