import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";

const PIXELS = { width: 512, height: 96 };
const LETTERS = 56;
/** Metres high close up. Past `GROWS_FROM` metres it grows, so that it is as large to the eye from anywhere. */
const TALL = 0.2;
const GROWS_FROM = 9;
/** Metres over the middle of the body, and more as the tag grows. */
const OVER = 1.12;
/** After the sea and the clouds, before the rain (`seeThroughOrder.ts`): it can be seen across water. */
const ORDER = 0.9;

/** The friend's name over their head, turned to the player, and read from any distance the world is drawn to. */
export class NameTag {
  readonly mesh: Mesh;
  private readonly picture: DynamicTexture;
  private words = "";

  constructor(scene: Scene) {
    this.mesh = CreatePlane(
      "friend-name",
      { height: TALL, width: (TALL * PIXELS.width) / PIXELS.height },
      scene,
    );
    this.picture = new DynamicTexture("friend-name", PIXELS, scene, true);
    this.picture.hasAlpha = true;
    const material = new StandardMaterial("friend-name", scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.White();
    material.diffuseTexture = this.picture;
    material.emissiveTexture = this.picture;
    material.opacityTexture = this.picture;
    material.fogEnabled = false;
    this.mesh.material = material;
    this.mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.mesh.alphaIndex = ORDER;
    this.mesh.isPickable = false;
  }

  say(words: string): void {
    if (words === this.words) return;
    this.words = words;
    const context = this.picture.getContext();
    const { width, height } = PIXELS;
    context.clearRect(0, 0, width, height);
    context.font = `600 ${LETTERS}px Georgia, serif`;
    const across = Math.max(width * 0.04, (width - context.measureText(words).width) / 2);
    context.lineJoin = "round";
    context.lineWidth = 12;
    context.strokeStyle = "rgb(40 26 14)";
    context.strokeText(words, across, height * 0.7);
    context.fillStyle = "rgb(250 238 208)";
    context.fillText(words, across, height * 0.7);
    this.picture.update();
  }

  /** Over a body at `at`, seen from `away` metres. */
  place(at: Vector3, away: number): void {
    const grown = Math.max(1, away / GROWS_FROM);
    this.mesh.position.set(at.x, at.y + OVER + TALL * 0.5 * grown, at.z);
    this.mesh.scaling.setAll(grown);
  }

  dispose(): void {
    this.mesh.dispose(false, true);
  }
}
