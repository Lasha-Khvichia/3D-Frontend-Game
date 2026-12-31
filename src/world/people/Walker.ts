import type { Step } from "./paths/findPath";

/** Radians a second he turns, and metres a second squared he gathers and loses speed by. */
const TURN = 4.2;
const GATHER = 1.9;
const STOP = 3.4;
/** He turns towards the next corner when this near to one. */
const CORNER = 0.32;
/** And has arrived when this near to the end. */
const THERE = 0.06;

/** The turn from one heading to another, the short way round. */
export function turnTo(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** Somebody's feet: where they are, which way they face, and the corners they still have to walk to. */
export class Walker {
  speed = 0;
  private path: readonly Step[] = [];
  private next = 0;

  constructor(
    public x: number,
    public z: number,
    public heading: number,
  ) {}

  get isWalking(): boolean {
    return this.next < this.path.length;
  }

  /** The end of the walk he is on. */
  get end(): Step | null {
    return this.path.at(-1) ?? null;
  }

  walk(path: readonly Step[]): void {
    this.path = path;
    this.next = 0;
  }

  /** Straight there, not seen on the way. */
  stand(x: number, z: number, heading: number): void {
    [this.x, this.z, this.heading] = [x, z, heading];
    this.speed = 0;
    this.walk([]);
  }

  /** Turns on the spot. True once he faces that way. */
  turn(heading: number, seconds: number): boolean {
    const left = turnTo(this.heading, heading);
    this.heading += Math.max(-TURN * seconds, Math.min(TURN * seconds, left)) * 0.7;
    return Math.abs(left) < 0.04;
  }

  /** One step along the way at a pace; a pace of 0 brings him to a stand. */
  step(pace: number, seconds: number): void {
    const corner = this.path[this.next];
    const [dx, dz] = corner ? [corner.x - this.x, corner.z - this.z] : [0, 0];
    const far = Math.hypot(dx, dz);
    const isLast = this.next === this.path.length - 1;
    let wanted = corner ? pace : 0;
    if (corner && pace > 0) {
      const off = turnTo(this.heading, Math.atan2(dx, dz));
      this.heading += Math.max(-TURN * seconds, Math.min(TURN * seconds, off));
      // Round a sharp corner he slows, and to a stop at the end.
      wanted *= Math.max(0.12, Math.cos(Math.min(Math.abs(off), 1.5)));
      if (isLast) wanted = Math.min(wanted, Math.max(0.25, Math.sqrt(2 * STOP * 0.5 * far)));
    }
    const change = wanted - this.speed;
    this.speed += Math.max(-STOP * seconds, Math.min(GATHER * seconds, change));
    if (!corner) return;
    // To the corner, not past it: his feet follow his nose, but never circle a point.
    const go = Math.min(this.speed * seconds, far);
    const straight = Math.min(1, CORNER / Math.max(far, 0.01));
    const [towardX, towardZ] = far > 0 ? [dx / far, dz / far] : [0, 0];
    this.x += (Math.sin(this.heading) * (1 - straight) + towardX * straight) * go;
    this.z += (Math.cos(this.heading) * (1 - straight) + towardZ * straight) * go;
    if (far < (isLast ? THERE : CORNER)) this.next += 1;
  }
}
