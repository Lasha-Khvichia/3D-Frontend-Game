import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { Inventory } from "../../items/Inventory";
import type { SunGodRays } from "../../world/SunGodRays";
import { createSnowLump, lumpWidth } from "../../world/weather/snow/deep/createSnowLump";
import type { BroomLean } from "../flight/BroomLean";
import { FROM_THE_NOSE, HeldBroom } from "../flight/HeldBroom";
import { createHoe } from "./createHoe";
import { createLantern, type HeldLantern } from "./createLantern";
import { createShovel, LOAD_PLACE } from "./createShovel";
import { createSword } from "./createSword";
import { FarmThings } from "./FarmThings";
import { restPlaces, show, swayAt } from "./handPlaces";
import { shovelPose } from "./shovelPoses";
import { ShovelWork, type ShovelMoment } from "./ShovelWork";
import { SwordSwing } from "./SwordSwing";
import { SWORD_REST, swordPose } from "./swordPoses";
import { ToolDip } from "./ToolDip";
import { Waist } from "./Waist";
import { EYES_ONLY_LAYER } from "../eyesOnlyLayer";

/** After the world and after the aiming mark, so nothing is ever drawn over your hands. */
const IN_HAND = 2;

const dipped = new Vector3();

/**
 * What the player is carrying, drawn in front of the camera.
 *
 * Everything is parented to the camera itself, so it inherits the smoothing the
 * camera already gets between simulation steps — the rule anything the player
 * watches move at speed has to follow, got for free rather than written twice.
 *
 * Kept off the god rays' occlusion pass, or a hoe a handspan from the lens
 * blots out the sun; and drawn last, over everything, with the depth cleared,
 * so a sword held against a wall stays in your hand instead of in the stone.
 */
export class HeldItems {
  private readonly hoe: Mesh;
  private readonly sword: Mesh;
  private readonly shovel: Mesh;
  /** The snow on the shovel's blade. */
  private readonly load: Mesh;
  private readonly lantern: HeldLantern;
  private readonly waist: Waist;
  private readonly farmThings: FarmThings;
  private readonly broom: HeldBroom;
  private readonly swing = new SwordSwing();
  readonly dip = new ToolDip();
  readonly shovelWork = new ShovelWork();
  /** What the shovel did in the last step. */
  shovelMoment: ShovelMoment = null;
  private seconds = 0;

  /** Where the lantern hangs in the world, for the lamps the shaders are given. */
  readonly lampPlace = new Vector3();

  constructor(
    scene: Scene,
    private readonly camera: TargetCamera,
    godRays: SunGodRays,
  ) {
    this.hoe = createHoe(scene);
    this.sword = createSword(scene);
    this.shovel = createShovel(scene);
    this.load = createSnowLump(scene, "shovel-load");
    this.load.parent = this.shovel;
    this.load.position.set(0, LOAD_PLACE.y, LOAD_PLACE.z);
    // Its flat underside on the blade, whose face is the shovel's own +z.
    this.load.rotation.x = Math.PI / 2;
    this.lantern = createLantern(scene);
    this.waist = new Waist(scene, camera);
    this.farmThings = new FarmThings(scene);
    this.broom = new HeldBroom(scene, camera);
    const inHand = [this.hoe, this.sword, this.shovel, this.lantern.root, ...this.farmThings.held];
    for (const held of inHand) held.parent = camera;
    const lantern = this.lantern.root.getChildMeshes();
    const tools = [this.hoe, this.sword, this.shovel, this.load, ...this.farmThings.meshes];
    for (const node of [...tools, this.broom.mesh, ...lantern, ...this.waist.belt]) {
      node.isPickable = false;
      node.checkCollisions = false;
      node.receiveShadows = false;
      node.renderingGroupId = IN_HAND;
      node.layerMask = EYES_ONLY_LAYER;
      godRays.excludeFromOcclusion(node);
    }
  }

  /** Once per drawn frame, after the camera has been turned: keeps the waist level, and the broom as it flies. */
  present(progress: number, lean: BroomLean): void {
    this.waist.present();
    this.broom.present(progress, lean);
    this.showLoad();
  }

  /** The snow on the blade as it is now, after the step has filled or emptied it. */
  private showLoad(): void {
    const { load } = this.shovelWork;
    this.load.setEnabled(load > 0);
    this.load.scaling.setAll(Math.max(0.01, lumpWidth(load)));
  }

  /** The flame's own material, for whoever decides how brightly it burns. */
  get flame(): StandardMaterial {
    return this.lantern.flame;
  }

  /** Whether the sword began a swing in this step. */
  get swordSwung(): boolean {
    return this.swing.began;
  }

  /**
   * Places everything for this step. True on the one step a swung sword bites.
   * On the broom the hands hold only that, and a lantern hangs from its nose.
   */
  update(
    seconds: number,
    inventory: Inventory,
    walkShare: number,
    attack: boolean,
    flying: boolean,
  ): boolean {
    this.seconds += seconds;
    const main = flying ? null : inventory.mainHand;
    const places = restPlaces(flying ? inventory.mainHand : main, inventory);
    const holdingSword = main?.id === "sword";
    const struck = this.swing.update(seconds, attack, holdingSword);
    const sway = swayAt(this.seconds, walkShare);
    const swingAt = this.swing.progress;

    this.dip.update(seconds);
    const working = dipped.copyFrom(sway).addInPlace(this.dip.offset);
    this.broom.place(flying, main?.id === "broom", sway);
    show(this.hoe, flying ? null : places.hoe, working, this.dip.tip);
    this.farmThings.place(main, working, this.dip.tip);
    show(
      this.sword,
      holdingSword ? (swingAt === null ? SWORD_REST : swordPose(swingAt)) : null,
      sway,
    );
    const holdingShovel = main?.id === "shovel";
    this.shovelMoment = this.shovelWork.update(seconds, attack, holdingShovel);
    show(this.shovel, holdingShovel ? shovelPose(this.shovelWork) : null, sway);
    if (places.lantern) {
      // On the belt the lantern hangs from the waist; in the hand, from the camera.
      const carried = places.onBelt ? this.waist.node : this.camera;
      this.lantern.root.parent = flying ? this.broom.node : carried;
    }
    show(this.lantern.root, places.lantern && flying ? FROM_THE_NOSE : places.lantern, sway);
    if (places.lantern) {
      this.lantern.root.computeWorldMatrix(true);
      this.lampPlace.copyFrom(this.lantern.root.absolutePosition);
    }
    return struck;
  }
}
