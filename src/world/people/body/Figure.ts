import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { JOINTS, jointIndex, type JointName } from "./joints";

export type Side = "l" | "r";
/** The four limbs: what each hangs from, its two long bones, and what is at its end. */
const LIMBS = {
  arm: ["clavicle", "upperarm", "lowerarm", "hand"],
  leg: ["pelvis", "thigh", "calf", "foot"],
} as const;
export type LimbKind = keyof typeof LIMBS;

const FINGERS = ["index", "middle", "ring", "pinky"] as const;
/** How far each of a finger's three joints closes in a fist, in radians. */
const FIST = [1.25, 1.45, 0.8] as const;

type Limb = {
  readonly from: number;
  readonly upper: number;
  readonly lower: number;
  readonly end: number;
  readonly upperLong: number;
  readonly lowerLong: number;
  /** Undoes each bone's direction in the first stance, its hinge included. */
  readonly upperRest: Quaternion;
  readonly lowerRest: Quaternion;
};

const turned = new Quaternion();
const across = new Vector3();
const hinge = new Vector3();
const third = new Vector3();
const local = new Vector3();
const inverse = new Quaternion();

/**
 * A person's bones, bent into a pose.
 *
 * A pose is a turn at every joint and a shift of the hips. Poses are written from
 * the hips outward: the trunk with `bend`, then the limbs, either by the two
 * directions their long bones lie in (`point`) or by where the hand or the foot
 * should be (`reach`). `settle` works out where everything has come to.
 */
export class Figure {
  /** The turn at each joint, from its parent. */
  readonly turns = JOINTS.map(() => new Quaternion());
  /** How far the hips are moved from where they are when standing. */
  readonly shift = new Vector3();
  /** Where each joint is and how it is turned, from the ground between the feet: `settle` fills these. */
  readonly at = JOINTS.map((joint) => joint.at.clone());
  readonly facing = JOINTS.map(() => new Quaternion());

  /** Back to the first stance. */
  reset(): void {
    for (const turn of this.turns) turn.set(0, 0, 0, 1);
    this.shift.setAll(0);
  }

  /** Leans a joint forward, turns it to the right and tips it to the right, in radians. */
  bend(name: JointName, forward: number, right = 0, over = 0): void {
    Quaternion.RotationYawPitchRollToRef(right, forward, -over, this.turns[jointIndex(name)]!);
  }

  settle(): void {
    JOINTS.forEach(({ parent, offset }, index) => {
      const at = this.at[index]!;
      const facing = this.facing[index]!;
      const turn = this.turns[index]!;
      if (parent < 0) {
        at.copyFrom(offset);
        facing.copyFrom(turn);
        return;
      }
      offset.rotateByQuaternionToRef(this.facing[parent]!, at);
      at.addInPlace(this.at[parent]!);
      if (index === PELVIS) at.addInPlace(this.shift);
      this.facing[parent]!.multiplyToRef(turn, facing);
    });
  }

  /**
   * Lays a limb's two bones along two directions, given as whoever it hangs from
   * sees them. `out` is the axis its elbow or knee turns about.
   */
  point(kind: LimbKind, side: Side, upper: Vector3, lower: Vector3, out: Vector3): void {
    const limb = LIMB[kind][side];
    lie(upper, out, turned);
    turned.multiplyToRef(limb.upperRest, this.turns[limb.upper]!);
    lie(lower, out, turned);
    turned.multiplyToRef(limb.lowerRest, turned);
    Quaternion.InverseToRef(this.turns[limb.upper]!, inverse);
    inverse.multiplyToRef(turned, this.turns[limb.lower]!);
  }

  /**
   * Puts the wrist or the ankle at `target`, the elbow or the knee towards
   * `pole`, both from the ground between the feet. Needs `settle` for the trunk
   * first. A target out of reach is reached for with a straight limb.
   */
  reach(kind: LimbKind, side: Side, target: Vector3, pole: Vector3): void {
    const limb = LIMB[kind][side];
    Quaternion.InverseToRef(this.facing[limb.from]!, inverse);
    target.subtractToRef(this.at[limb.upper]!, reachTo);
    reachTo.rotateByQuaternionToRef(inverse, reachTo);
    pole.rotateByQuaternionToRef(inverse, polar);
    const { upperLong, lowerLong } = limb;
    const far = Math.min(reachTo.length(), (upperLong + lowerLong) * 0.999);
    reachTo.normalize();
    const along = (upperLong ** 2 - lowerLong ** 2 + far ** 2) / (2 * far);
    const aside = Math.sqrt(Math.max(0, upperLong ** 2 - along ** 2));
    polar.subtractInPlace(reachTo.scaleToRef(Vector3.Dot(polar, reachTo), across)).normalize();
    bentAt.copyFrom(reachTo).scaleInPlace(along).addInPlace(polar.scaleInPlace(aside));
    reachTo.scaleInPlace(far).subtractInPlace(bentAt);
    Vector3.CrossToRef(bentAt, reachTo, outward);
    if (outward.lengthSquared() < 1e-9) outward.set(kind === "arm" ? -1 : 1, 0, 0);
    this.point(kind, side, bentAt.normalize(), reachTo.normalize(), outward.normalize());
  }

  /** Turns a hand or a foot to face as given, whatever the limb above it does. Needs `settle`. */
  face(kind: LimbKind, side: Side, facing: Quaternion): void {
    const { lower, end } = LIMB[kind][side];
    Quaternion.InverseToRef(this.facing[lower]!, inverse);
    inverse.multiplyToRef(facing, this.turns[end]!);
  }

  /** Closes a hand: 0 is flat, 1 is a fist. */
  close(side: Side, share: number): void {
    const { curl, thumb } = HANDS[side];
    for (const finger of FINGERS) {
      FIST.forEach((most, bone) => {
        const joint = jointIndex(`${finger}_0${bone + 1}_${side}` as JointName);
        Quaternion.RotationAxisToRef(curl, most * share, this.turns[joint]!);
      });
    }
    for (const bone of [1, 2, 3] as const) {
      const joint = jointIndex(`thumb_0${bone}_${side}`);
      Quaternion.RotationAxisToRef(thumb, (bone === 1 ? 0.3 : 0.55) * share, this.turns[joint]!);
    }
  }

  /** A point fixed to a joint, given where it is in the first stance. */
  follow(name: JointName, from: Vector3, out: Vector3): Vector3 {
    const index = jointIndex(name);
    from.subtractToRef(JOINTS[index]!.at, local);
    local.rotateByQuaternionToRef(this.facing[index]!, out);
    return out.addInPlace(this.at[index]!);
  }

  copyFrom(other: Figure): void {
    this.shift.copyFrom(other.shift);
    this.turns.forEach((turn, index) => turn.copyFrom(other.turns[index]!));
  }

  /** Moves this pose `share` of the way on to another. */
  blend(other: Figure, share: number): void {
    Vector3.LerpToRef(this.shift, other.shift, share, this.shift);
    this.turns.forEach((turn, index) =>
      Quaternion.SlerpToRef(turn, other.turns[index]!, share, turn),
    );
  }
}

const PELVIS = jointIndex("pelvis");
const reachTo = new Vector3();
const polar = new Vector3();
const bentAt = new Vector3();
const outward = new Vector3();

/** The turn that lays the x axis along `along` and the y axis as near `out` as it can be. */
function lie(along: Vector3, out: Vector3, into: Quaternion): Quaternion {
  hinge.copyFrom(along).scaleInPlace(-Vector3.Dot(out, along)).addInPlace(out).normalize();
  Vector3.CrossToRef(along, hinge, third);
  return Quaternion.RotationQuaternionFromAxisToRef(along, hinge, third, into);
}

function limb(kind: LimbKind, side: Side): Limb {
  const [from, upper, lower, end] = LIMBS[kind].map((name) =>
    jointIndex((name === "pelvis" ? name : `${name}_${side}`) as JointName),
  ) as [number, number, number, number];
  const upperLies = JOINTS[lower]!.offset.clone();
  const lowerLies = JOINTS[end]!.offset.clone();
  const [upperLong, lowerLong] = [upperLies.length(), lowerLies.length()];
  upperLies.normalize();
  lowerLies.normalize();
  // His elbows are a little bent to begin with, which shows how they turn. His knees are straight.
  const out =
    kind === "arm" ? Vector3.Cross(upperLies, lowerLies).normalize() : new Vector3(1, 0, 0);
  const undone = (along: Vector3) => Quaternion.Inverse(lie(along, out, new Quaternion()));
  return {
    ...{ from, upper, lower, end, upperLong, lowerLong },
    ...{ upperRest: undone(upperLies), lowerRest: undone(lowerLies) },
  };
}

const LIMB = {
  arm: { l: limb("arm", "l"), r: limb("arm", "r") },
  leg: { l: limb("leg", "l"), r: limb("leg", "r") },
};

/**
 * A hand in the first stance: the way the fingers lie, the way from the little finger
 * to the first, the way the palm looks, and the axes the fingers and the thumb close about.
 */
function hand(side: Side) {
  const at = (name: string) => JOINTS[jointIndex(`${name}_${side}` as JointName)]!.at;
  const fingers = at("middle_01").subtract(at("hand")).normalize();
  const across = at("index_01").subtract(at("pinky_01")).normalize();
  across.subtractInPlace(fingers.scale(Vector3.Dot(across, fingers))).normalize();
  const palm = Vector3.Cross(fingers, across).normalize();
  if (palm.y > 0) palm.scaleInPlace(-1);
  // About this axis a small turn carries the fingertips towards the palm.
  const curl = Vector3.Cross(fingers, palm).normalize();
  const thumb = Vector3.Cross(
    at("thumb_03").subtract(at("thumb_01")).normalize(),
    palm,
  ).normalize();
  return { fingers, across, palm, curl, thumb };
}

export const HANDS = { l: hand("l"), r: hand("r") };
