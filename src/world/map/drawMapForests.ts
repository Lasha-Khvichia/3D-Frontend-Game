import { TREE_CELL } from "../forest/forestCells";
import { woodShareAt } from "../forest/woodShare";
import type { HeightGrid } from "../terrain/HeightGrid";
import type { LandOverview } from "../terrain/landOverview";
import { SEA_LEVEL } from "../terrain/terrainConstants";
import { MAP_PIXELS, type MapFrame } from "./mapFrame";

const INK = "rgb(72, 50, 30)";
const FIR = "rgb(104, 118, 74)";
const LEAFY = "rgb(122, 136, 80)";
/** Pixels between one drawn tree and the next, and how far each may stand off its place. */
const APART = 13;
const STRAY = 9;
/** A mapmaker draws one tree for many: a light wood still needs enough of them to read as one. */
const DRAWN = 0.55;
/** Where no forest stands: metres over the water, up a mountain, and rise per metre. */
const DRY = 1.5;
const TREE_LINE = 66;
const TOO_STEEP = 0.55;
/** Above this height, or by its own dice, a tree is drawn as a fir. */
const FIRS_FROM = 30;

/**
 * The forests, drawn as a mapmaker does: small trees, close together in a
 * deep forest and scattered in a light one, the further ones behind. A row at
 * a time, for `paintInSlices`.
 */
export function* drawMapForests(
  context: CanvasRenderingContext2D,
  { centreX, centreZ, halfExtent, metresPerPixel }: MapFrame,
  grid: HeightGrid,
  overview: LandOverview,
): Generator<void, void, void> {
  context.lineWidth = 1.1;
  context.strokeStyle = INK;
  for (let row = 0; row * APART < MAP_PIXELS; row += 1) {
    for (let column = 0; column * APART < MAP_PIXELS; column += 1) {
      const px = column * APART + (dice(column, row, 1) - 0.5) * STRAY;
      const py = row * APART + (dice(column, row, 2) - 0.5) * STRAY;
      const x = (px + 0.5) * metresPerPixel - halfExtent + centreX;
      const z = halfExtent - (py + 0.5) * metresPerPixel + centreZ;
      const share = woodShareAt(x, z);
      if (share < 0.03 || dice(column, row, 3) > share ** DRAWN) continue;
      const height = overview.heightAt(x, z);
      if (height > TREE_LINE || !dryAndLevel(x, z, height, grid, overview)) continue;
      drawTree(context, px, py, height > FIRS_FROM || dice(column, row, 4) < 0.45);
    }
    yield;
  }
}

function dryAndLevel(
  x: number,
  z: number,
  height: number,
  grid: HeightGrid,
  overview: LandOverview,
): boolean {
  if (height < Math.max(SEA_LEVEL, grid.riverSurfaceAt(x, z)) + DRY) return false;
  const reach = TREE_CELL * 2;
  const riseX = overview.heightAt(x + reach, z) - overview.heightAt(x - reach, z);
  const riseZ = overview.heightAt(x, z + reach) - overview.heightAt(x, z - reach);
  return Math.hypot(riseX, riseZ) < TOO_STEEP * reach * 2;
}

function drawTree(context: CanvasRenderingContext2D, px: number, py: number, fir: boolean): void {
  context.fillStyle = fir ? FIR : LEAFY;
  context.beginPath();
  if (fir) {
    context.moveTo(px, py - 8);
    context.lineTo(px + 4.4, py + 4);
    context.lineTo(px - 4.4, py + 4);
    context.closePath();
  } else {
    context.arc(px, py - 1, 4.6, 0, Math.PI * 2);
  }
  context.fill();
  context.stroke();
}

/** A number from 0 to 1 for a place on the paper, the same on every map. */
function dice(column: number, row: number, question: number): number {
  const mixed = Math.sin(column * 127.1 + row * 311.7 + question * 74.7) * 43758.5453;
  return mixed - Math.floor(mixed);
}
