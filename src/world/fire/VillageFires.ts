import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import type { Scene } from "@babylonjs/core/scene";
import { insideFootprint, type Footprint } from "../footprint";
import type { House } from "../houses/buildHouse";
import { createSoftDotTexture } from "./createSoftDotTexture";
import { createSteamPuff, puffSteam } from "./createSteamPuff";
import { fireFlicker } from "./fireFlicker";
import { Hearth } from "./Hearth";
import { placeHearth } from "./placeHearth";

/**
 * Flames are small and indoors, so they are only simulated close up.
 *
 * The village is about 70 m end to end, so a generous radius would have every
 * fire in it running at once from anywhere on the street. At 20 m only the two
 * or three houses you could actually see into are burning.
 */
const FIRE_RADIUS = 20;
/** Smoke is the village's silhouette, so it runs from much further off. */
const SMOKE_RADIUS = 150;
/** How far the firelight reaches. Short, so it does not leak between houses. */
const LIGHT_RANGE = 8;
const LIGHT_INTENSITY = 0.85;
/** Metres from the flames at which a hand can put them out, or light them. */
const REACH = 2.1;

/** Told when the player lights a fire or puts one out, and where. */
type TendedListener = (lit: boolean, at: Vector3) => void;

/**
 * Every fireplace in the village.
 *
 * There is exactly **one** firelight for the whole village, moved to whichever
 * fire the player is nearest. Ten point lights would blow past the four a
 * standard material will consider at once, and the player can only ever be in
 * one room, so nine of them would light nothing anybody could see.
 *
 * Every fire burns until the player puts it out, and stays out until they
 * light it again: the saved game keeps which are out (`fireSection`).
 */
export class VillageFires {
  readonly hearths: Hearth[];
  /** The one firelight, for the shadows cast inside the house it is lit in. */
  readonly light: PointLight;
  /** The house the player stands in, by its place in the list; -1 outside every house. */
  houseInside = -1;
  private readonly floors: readonly Footprint[];
  private readonly steam: ParticleSystem;
  private tended: TendedListener = () => {};
  private flickerTime = 0;

  constructor(scene: Scene, houses: readonly House[]) {
    const material = new StandardMaterial("hearthstone", scene);
    material.diffuseColor = new Color3(0.44, 0.42, 0.39);
    material.specularColor = Color3.Black();
    const texture = createSoftDotTexture(scene, "ember");
    this.floors = houses.map((house) => house.footprint);

    this.hearths = houses.map(
      (house) =>
        new Hearth(
          scene,
          placeHearth(house.blueprint, house.centreX, house.centreZ),
          material,
          texture,
        ),
    );

    this.steam = createSteamPuff(scene, texture);

    this.light = new PointLight("firelight", new Vector3(0, -50, 0), scene);
    this.light.diffuse = new Color3(1, 0.6, 0.28);
    this.light.specular = Color3.Black();
    this.light.range = LIGHT_RANGE;
    this.light.intensity = 0;
  }

  /** Chimney stacks are tall and worth a shadow. */
  get shadowCasters(): AbstractMesh[] {
    return this.hearths.map((hearth) => hearth.stonework);
  }

  /** The fire a hand can reach: that of the house the player stands in. */
  inReach(player: Vector3): Hearth | null {
    const own = this.hearths[this.houseInside];
    return own && Vector3.Distance(player, own.firePoint) < REACH ? own : null;
  }

  /** Puts a fire out, or lights it. */
  tend(hearth: Hearth): void {
    hearth.setLit(!hearth.isLit);
    if (!hearth.isLit) puffSteam(this.steam, hearth.firePoint);
    this.tended(hearth.isLit, hearth.firePoint);
  }

  onTended(listener: TendedListener): void {
    this.tended = listener;
  }

  /** The houses whose fire is out, by name, for the saved game. */
  get out(): string[] {
    return this.hearths.filter((hearth) => !hearth.isLit).map((hearth) => hearth.houseName);
  }

  leaveOut(houseNames: readonly string[]): void {
    for (const hearth of this.hearths) {
      if (houseNames.includes(hearth.houseName)) hearth.leaveCold();
    }
  }

  update(seconds: number, player: Vector3): void {
    this.flickerTime += seconds;
    let nearest: Hearth | null = null;
    let nearestDistance = Infinity;
    for (const hearth of this.hearths) {
      const distance = Vector3.Distance(player, hearth.firePoint);
      hearth.burn(seconds);
      hearth.setFireRunning(distance < FIRE_RADIUS);
      hearth.setSmokeRunning(distance < SMOKE_RADIUS);
      if (hearth.glow > 0 && distance < nearestDistance)
        [nearest, nearestDistance] = [hearth, distance];
    }
    // Inside a house its own fire is the one lit, even with a neighbour's
    // nearer through the gable wall, and even out: no light comes through walls.
    this.houseInside = this.floors.findIndex((floor) => insideFootprint(floor, player.x, player.z));
    const own = this.hearths[this.houseInside];
    if (own) [nearest, nearestDistance] = [own, Vector3.Distance(player, own.firePoint)];

    if (!nearest || nearestDistance > LIGHT_RANGE) {
      this.light.intensity = 0;
      return;
    }
    this.light.position.copyFrom(nearest.firePoint);
    this.light.position.y += 0.35;
    this.light.intensity = LIGHT_INTENSITY * fireFlicker(this.flickerTime) * nearest.glow;
  }
}
