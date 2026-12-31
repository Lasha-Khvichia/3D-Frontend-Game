/**
 * What anything standing on the world needs to know about the ground under it.
 *
 * The player depends on this and not on the terrain itself, so the rules for
 * walking — slopes, wading, the edge of the world — can be exercised against
 * a hand-made surface without growing an island first.
 */
export type Ground = {
  /** Height of the drawn surface. */
  heightAt(x: number, z: number): number;
  /** Rise per metre along x and along z. */
  slopeAt(x: number, z: number, out: { x: number; z: number }): void;
  /** Height of whatever water is here — the sea, or a river running downhill. */
  waterSurfaceAt(x: number, z: number): number;
  /** How deep the water is standing here, or 0 on dry land. */
  waterDepthAt(x: number, z: number): number;
  /** Metres inside the coast; negative out at sea. */
  inlandAt(x: number, z: number): number;
  /**
   * The height that bears feet this high here in this step: the ground's, or
   * over it on snow that carries them. Sinking in takes its time, and so does
   * treading up onto it. The ground's own height if absent.
   */
  footingAt?(x: number, z: number, feet: number): number;
  /** What is left of a fall's speed after one step through whatever lies here, metres a second. */
  slowFall?(x: number, z: number, feet: number, speed: number, seconds: number): number;
  /**
   * Share of normal walking speed left to a body here with its feet this
   * high, going one metre `toward`: 1 on firm ground, less into deep snow, and
   * 0 where nobody gets through.
   */
  paceAt?(x: number, z: number, towardX: number, towardZ: number, feet: number): number;
  /** Share of a jump left to legs that stand here. */
  jumpAt?(x: number, z: number, feet: number): number;
  /**
   * How the water here is moving, metres a second, `below` metres under its
   * surface: what carries a swimmer up a wave and down again. Still if absent.
   */
  waterMotionAt?(
    x: number,
    z: number,
    below: number,
    out: { x: number; y: number; z: number },
  ): void;
};

/** The height at which feet put down here come to rest. */
export const restingAt = (ground: Ground, x: number, z: number): number =>
  ground.footingAt?.(x, z, -Infinity) ?? ground.heightAt(x, z);
