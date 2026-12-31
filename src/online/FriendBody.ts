import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { createBroom } from "../player/flight/createBroom";
import { PLAYER_HEIGHT } from "../player/createPlayerBean";
import { Bearing } from "../world/people/Bearing";
import { createBodyMaterials, throwLightBack } from "../world/people/body/bodyMaterials";
import { levelAt } from "../world/people/body/levelAt";
import { loadBody, type Body } from "../world/people/body/loadBody";
import { PersonBody, type Wardrobe } from "../world/people/body/PersonBody";
import type { Chopping } from "../world/people/poses/chop";
import { turnTo } from "../world/people/Walker";
import { WOODCUTTER } from "../world/people/woodcutter";
import type { Shown } from "./FriendTrack";
import { NameTag } from "./NameTag";

/** Without the woodcutter's hat and jerkin, so that nobody takes the one for the other. */
const WEARS: Wardrobe = {
  day: ["skin", "hose", "breeches", "doublet", "shoes", "hair", "beard", "brows"],
  // Never seen in bed, so never sewn: joining would stop the game for twice as long.
  night: [],
};
const HALF = PLAYER_HEIGHT / 2;
/** Metres from the feet up to the broom, as the player's own body has it (`BodyBroom`). */
const SEAT = HALF - 0.3;
/** Radians a swimmer lies forward, and how much of where they look their broom's nose follows. */
const LIES = 1.25;
const NOSE = 0.5;
/** Nearer than this we would look out from inside their head: a guest arrives where the host stands. */
const INSIDE = 0.65;
/** Frames of everything drawn once the shape is here, and how deep in the ground: nobody sees them. */
const WARM_FOR = 4;
const BURIED = -60;
/** Share of a new speed taken each step: their legs do not jerk with the network. */
const STEADIES = 0.15;

const unused: Chopping = {
  ...{ butt: new Vector3(), along: new Vector3(), edge: new Vector3(), log: new Vector3() },
};

/**
 * The friend, as our game draws them: a villager's body, walking, swimming or on a broom, and
 * their name over it. It is made when they join, so a game played alone never pays for it.
 */
export class FriendBody {
  private readonly body: PersonBody;
  private readonly broom: Mesh;
  private readonly tag: NameTag;
  private readonly bearing = new Bearing();
  private readonly was = new Vector3();
  private readonly at = new Vector3();
  private readonly lift = new Vector3();
  private yawWas = 0;
  private yaw = 0;
  private lean = 0;
  private speed = 0;
  private time = 0;
  private stands = false;
  /** Frames of drawing everything still to come. */
  private warming = 0;

  constructor(
    scene: Scene,
    private readonly name: string,
  ) {
    const { id } = WOODCUTTER;
    this.body = new PersonBody(scene, "friend", createBodyMaterials(scene, id), WEARS);
    this.broom = createBroom(scene, "friend-broom");
    this.broom.isPickable = false;
    this.tag = new NameTag(scene);
    this.drawEverything(false);
    loadBody(`models/${id}.glb`).then(
      (shape) => this.arrive(shape, scene),
      (error: unknown) =>
        console.warn("Your friend's body did not load: only a name shows.", error),
    );
  }

  /** Everything that throws a shadow, and is too small to hold up a shaft of sunlight. */
  get meshes(): readonly Mesh[] {
    return [...this.body.meshes, this.broom];
  }

  get tagMesh(): Mesh {
    return this.tag.mesh;
  }

  /** Every step. `daylight` is what is thrown back at a face: 0 at night, 1 by day. */
  update(seconds: number, shown: Shown, eye: Vector3, daylight: number): void {
    if (this.warming > 0) return;
    const { bearing } = this;
    this.time += seconds;
    this.was.copyFrom(this.at);
    this.yawWas = this.yaw;
    this.at.copyFrom(shown.at);
    this.yaw = shown.yaw;
    if (!this.stands) this.was.copyFrom(this.at);
    this.stands = true;

    const gone = Math.hypot(this.at.x - this.was.x, this.at.z - this.was.z);
    const pace = seconds > 0 ? Math.min(12, gone / seconds) : 0;
    this.speed += (pace - this.speed) * STEADIES;
    const [flies, swims] = [shown.way === "fly", shown.way === "swim"];
    this.lean += ((swims ? LIES : 0) - this.lean) * 0.08;
    bearing.take(flies ? "ride" : swims || this.speed > 0.15 ? "walk" : "stand");
    bearing.pose(seconds, this.time, swims ? 0.8 + this.speed * 0.3 : this.speed, SEAT, unused);
    if (!flies) bearing.look(0, -shown.pitch - this.lean * 0.6, seconds);

    const away = Vector3.Distance(eye, this.at);
    const level = away < INSIDE ? null : levelAt(away, 1);
    this.body.show(level, "day");
    if (level) this.body.take(bearing.figure);
    throwLightBack(this.body.materials, daylight);
    this.broom.setEnabled(flies && level !== null);
    this.broom.rotation.x = shown.pitch * NOSE;
    this.tag.mesh.setEnabled(away > INSIDE);
    this.tag.say(shown.paused ? `${this.name} (menu)` : this.name);
  }

  /** Every drawn frame: between the last two steps, like the eyes that look at it. */
  present(progress: number, eye: Vector3): void {
    if (!this.stands) return;
    const { root } = this.body;
    const yaw = this.yawWas + turnTo(this.yawWas, this.yaw) * progress;
    Vector3.LerpToRef(this.was, this.at, progress, middle);
    // Laid forward about the middle of the body, not about the feet.
    const [up, along] = [Math.cos(this.lean) * HALF, Math.sin(this.lean) * HALF];
    this.lift.set(Math.sin(yaw) * along, up, Math.cos(yaw) * along);
    root.rotation.set(this.lean, yaw, 0);
    middle.subtractToRef(this.lift, root.position);
    this.broom.position.set(middle.x, middle.y - HALF + SEAT, middle.z);
    this.broom.rotation.y = yaw;
    this.tag.place(middle, Vector3.Distance(eye, middle));
  }

  /** Their shape is here: all of it is drawn at once, or the first look at each part would stop the game. */
  private arrive(shape: Body, scene: Scene): void {
    this.body.arrive(shape);
    this.warming = WARM_FOR;
    this.drawEverything(true);
    for (const mesh of [this.body.root, this.broom, this.tag.mesh]) mesh.position.y = BURIED;
    const frames = scene.onAfterRenderObservable.add(() => {
      this.warming -= 1;
      if (this.warming > 0) return;
      frames.remove();
      if (!this.broom.isDisposed()) this.drawEverything(false);
    });
  }

  private drawEverything(on: boolean): void {
    this.body.drawEverything(on);
    for (const mesh of [this.broom, this.tag.mesh]) {
      mesh.alwaysSelectAsActiveMesh = on;
      mesh.setEnabled(on);
    }
  }

  dispose(): void {
    this.body.dispose();
    this.broom.dispose();
    this.tag.dispose();
  }
}

const middle = new Vector3();
