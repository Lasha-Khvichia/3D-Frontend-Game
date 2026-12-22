import type { Foot } from "../deep/SnowTread";
import type { Piece } from "./FloorSnow";

/** Half a boot's length and half its width, and metres from one bar of the sole to the next. */
const HALF_LENGTH = 0.15;
const HALF_WIDTH = 0.056;
const TREAD = 0.034;
/** The arch between heel and ball, which holds no snow: metres along the sole. */
const ARCH_FROM = -0.062;
const ARCH_TO = -0.012;
/** Radians the two halves of a bar slant, like the ribs of a leaf. */
const SLANT = 0.13;
/** The most crumbs left between the bars, thrown round the print, and clods off the boot's sides. */
const UNDER = 14;
const ROUND = 16;
const CLODS = 3;

const between = (from: number, to: number): number => from + (to - from) * Math.random();
const upTo = (most: number): number => Math.round(most * between(0.4, 1));

/**
 * What a boot leaves on a bare floor: the snow packed between the bars of its
 * sole, bar by bar, with crumbs in it and round it. `carried` is how much snow
 * the boot holds, 1 straight out of a drift; as it empties, more of each bar
 * is missing and the pieces are smaller.
 */
export function offTheSole(foot: Foot, carried: number): Piece[] {
  const pieces: Piece[] = [];
  const { towardX, towardZ } = foot;
  const put = (along: number, across: number, wide: number, long: number, turn: number): void => {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    pieces.push({
      x: foot.x + towardX * along + towardZ * across,
      z: foot.z + towardZ * along - towardX * across,
      wide,
      high: Math.min(wide, long) * between(0.5, 0.9),
      long,
      towardX: towardX * cos + towardZ * sin,
      towardZ: towardZ * cos - towardX * sin,
      lands: 0,
    });
  };
  const crumb = (along: number, across: number, size: number): void =>
    put(along, across, size, size * between(0.7, 1.3), between(0, 6));
  const whole = Math.min(1, 0.1 + carried);
  const packed = 0.7 + 0.3 * whole;
  for (let along = -HALF_LENGTH + 0.012; along <= HALF_LENGTH; along += TREAD) {
    if (along > ARCH_FROM && along < ARCH_TO) continue;
    const half = halfWidth(along);
    for (const side of [-1, 1]) {
      if (Math.random() > whole) continue;
      const wide = half * between(1, 1.4) * packed;
      const long = between(0.03, 0.041) * packed;
      put(along + between(-0.004, 0.004), side * half * 0.46, wide, long, side * SLANT);
    }
  }
  for (let i = upTo(UNDER * carried); i > 0; i -= 1) {
    const along = between(-HALF_LENGTH, HALF_LENGTH);
    crumb(along, between(-1, 1) * halfWidth(along), between(0.008, 0.02));
  }
  for (let i = upTo(ROUND * carried); i > 0; i -= 1) {
    // Nearer the boot than far from it, and mostly specks.
    const spread = between(0.4, 1.7);
    crumb(between(-0.17, 0.2) * spread, between(-0.1, 0.1) * spread, between(0.005, 0.016));
  }
  // The clods go first, while the boot is still caked.
  for (let i = Math.floor(CLODS * Math.random() * Math.max(0, carried * 2 - 0.9)); i > 0; i -= 1) {
    const side = Math.random() < 0.5 ? 1 : -1;
    crumb(between(-0.2, 0.2), side * between(0.07, 0.14), between(0.035, 0.07));
  }
  return pieces;
}

/** Rounded at the toe and the heel, and narrower behind the arch. */
function halfWidth(along: number): number {
  const widest = along > 0 ? HALF_WIDTH : HALF_WIDTH * 0.8;
  const toEnd = Math.max(0, (Math.abs(along) - HALF_LENGTH * 0.55) / (HALF_LENGTH * 0.45));
  return widest * Math.sqrt(1 - 0.65 * Math.min(1, toEnd) ** 2);
}
