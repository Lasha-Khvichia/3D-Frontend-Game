import { Bone } from "@babylonjs/core/Bones/bone";
import { Skeleton } from "@babylonjs/core/Bones/skeleton";
import { BoundingInfo } from "@babylonjs/core/Culling/boundingInfo";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { FINE_DETAIL_LAYER } from "../../fineDetailLayer";
import type { BodyMaterials } from "./bodyMaterials";
import type { Figure } from "./Figure";
import { JOINTS } from "./joints";
import { LEVELS, type Body, type Layer, type Level } from "./loadBody";

/** Which layers are hair, and so are drawn with its picture. */
const HAIR: readonly Layer[] = ["hair", "hairUnderHat", "beard", "brows"];

/**
 * What he can be seen in. By day everything; in bed the linen that is under it all
 * and never comes off.
 */
export const OUTFITS = {
  day: [
    ...(["skin", "hose", "breeches", "doublet", "jerkin", "shoes", "hat"] as const),
    ...(["hairUnderHat", "beard", "brows"] as const),
  ],
  night: ["skin", "feet", "linen", "hose", "hair", "beard", "brows"],
} as const satisfies Record<string, readonly Layer[]>;
export type Outfit = keyof typeof OUTFITS;
export type Wardrobe = Readonly<Record<Outfit, readonly Layer[]>>;

const ONE = Vector3.One();
/** The box he is always inside, whatever he does: his bones carry him far out of his first stance. */
const LOW = new Vector3(-1.7, -1.3, -1.7);
const HIGH = new Vector3(1.7, 2.7, 1.7);

type Drawn = Record<Outfit, Record<Level, readonly [cloth: Mesh, hair: Mesh]>>;

/**
 * A person as drawn: one set of bones, and for each outfit and each level of
 * detail two meshes, one for the skin and the clothes and one for the hair.
 *
 * Every outfit is put together once, when his shape arrives, and not drawn piece
 * by piece, so he costs two draw calls whatever he has on, and changing clothes
 * costs nothing. The meshes are there from the start, empty: the world is built
 * before his shape is here.
 */
export class PersonBody {
  readonly root: Mesh;
  private readonly skeleton: Skeleton;
  private readonly drawn: Drawn;
  private level: Level | null = null;
  private outfit: Outfit = "day";
  private arrived = false;
  private everything = false;

  constructor(
    scene: Scene,
    name: string,
    readonly materials: BodyMaterials,
    private readonly wears: Wardrobe = OUTFITS,
  ) {
    this.root = new Mesh(name, scene);
    this.skeleton = new Skeleton(`${name}-bones`, `${name}-bones`, scene);
    const bones: Bone[] = [];
    for (const { name: joint, parent, offset } of JOINTS) {
      const place = Matrix.Translation(offset.x, offset.y, offset.z);
      bones.push(new Bone(joint, this.skeleton, bones[parent] ?? null, place));
    }
    const mesh = (part: string, material: BodyMaterials["cloth"]): Mesh => {
      const made = new Mesh(`${name}-${part}`, scene);
      made.parent = this.root;
      made.material = material;
      made.skeleton = this.skeleton;
      made.isPickable = false;
      made.receiveShadows = true;
      made.layerMask = FINE_DETAIL_LAYER;
      made.setEnabled(false);
      return made;
    };
    const pair = (at: string) =>
      [mesh(`${at}-cloth`, materials.cloth), mesh(`${at}-hair`, materials.hair)] as const;
    const levels = (outfit: Outfit) => ({
      near: pair(`${outfit}-near`),
      mid: pair(`${outfit}-mid`),
      far: pair(`${outfit}-far`),
    });
    this.drawn = { day: levels("day"), night: levels("night") };
  }

  get meshes(): readonly Mesh[] {
    return Object.values(this.drawn).flatMap((levels) => LEVELS.flatMap((level) => levels[level]));
  }

  /** The two that are seen close up in an outfit, for the shadows by his own fire. */
  nearMeshes(outfit: Outfit): readonly Mesh[] {
    return this.drawn[outfit].near;
  }

  /** His shape, once it is here: every outfit is sewn together now. */
  arrive(body: Body): void {
    for (const [outfit, layers] of Object.entries(this.wears) as [Outfit, readonly Layer[]][]) {
      for (const level of LEVELS) {
        const [cloth, hair] = this.drawn[outfit][level];
        const worn = layers.filter((layer) => !HAIR.includes(layer));
        joined(body, level, worn)?.applyToMesh(cloth);
        const grown = layers.filter((layer) => HAIR.includes(layer));
        joined(body, level, grown)?.applyToMesh(hair);
        for (const mesh of [cloth, hair]) mesh.setBoundingInfo(new BoundingInfo(LOW, HIGH));
      }
    }
    this.arrived = true;
    this.apply();
  }

  /** Draws him at a level in an outfit, or not at all. */
  show(level: Level | null, outfit: Outfit): void {
    if (level === this.level && outfit === this.outfit) return;
    [this.level, this.outfit] = [level, outfit];
    this.apply();
  }

  /** For the loading frames: all of him drawn, wherever the player looks, so that no shader is left to build. */
  drawEverything(on: boolean): void {
    this.everything = on;
    for (const mesh of this.meshes) mesh.alwaysSelectAsActiveMesh = on;
    this.apply();
  }

  /** For a body that comes and goes with a player: the villagers never do. */
  dispose(): void {
    this.root.dispose();
    this.skeleton.dispose();
    for (const material of Object.values(this.materials)) material.dispose(false, true);
  }

  private apply(): void {
    if (!this.arrived) return;
    for (const [own, levels] of Object.entries(this.drawn)) {
      for (const each of LEVELS) {
        const seen = this.everything || (own === this.outfit && each === this.level);
        for (const mesh of levels[each]) mesh.setEnabled(seen);
      }
    }
  }

  /** Bends the bones into a pose. */
  take(figure: Figure): void {
    JOINTS.forEach(({ offset }, index) => {
      const bone = this.skeleton.bones[index]!;
      const from = index === PELVIS ? offset.addToRef(figure.shift, moved) : offset;
      Matrix.ComposeToRef(ONE, figure.turns[index]!, from, bone.getLocalMatrix());
      bone.markAsDirty();
    });
  }
}

const PELVIS = JOINTS.findIndex((joint) => joint.name === "pelvis");
const moved = new Vector3();

/** Every layer worn, as one shape. */
function joined(body: Body, level: Level, layers: readonly Layer[]): VertexData | null {
  const shapes = layers.flatMap((layer) => body.get(`${level}-${layer}`)?.clone() ?? []);
  const [first, ...others] = shapes;
  if (!first) return null;
  return others.length > 0 ? first.merge(others, true) : first;
}
