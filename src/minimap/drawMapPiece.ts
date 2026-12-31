import type { WorldMapPicture } from "../world/map/paintWorldMap";

/** The sheet's own colour, for what lies past its edge and until the map is painted. */
const PAPER = "rgb(222 205 166)";
const INK = "rgb(66 44 26)";
/** The arrow on the big map (`.world-map__you`). */
const RED = "rgb(170 36 28)";

/**
 * Fills the mini-map's canvas with the piece of the world map round the player, `reach`
 * metres each way: the names of the settlements, an N for north, and an arrow for them.
 */
export function drawMapPiece(
  canvas: HTMLCanvasElement,
  map: WorldMapPicture | null,
  you: { readonly x: number; readonly z: number; readonly yaw: number },
  reach: number,
): void {
  const context = canvas.getContext("2d");
  if (!context) return;
  const size = canvas.width;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, size, size);
  if (map) copyPiece(context, map, you.x, you.z, reach);
  for (const label of map?.labels ?? []) {
    if (label.kind !== "settlement") continue;
    const across = ((label.x - you.x) / reach + 1) * (size / 2);
    const down = ((you.z - label.z) / reach + 1) * (size / 2);
    write(context, label.text, across, down - size * 0.1, size * 0.06, INK);
  }
  write(context, "N", size / 2, size * 0.075, size * 0.09, RED);
  drawArrow(context, you.yaw);

  const line = size * 0.012;
  context.strokeStyle = INK;
  context.lineWidth = line;
  context.strokeRect(line, line, size - line * 2, size - line * 2);
}

type Context = CanvasRenderingContext2D;

function copyPiece(context: Context, map: WorldMapPicture, x: number, z: number, reach: number) {
  const pixelsPerMetre = map.canvas.width / (map.halfExtent * 2);
  const left = (x - reach - map.centreX + map.halfExtent) * pixelsPerMetre;
  const top = (map.centreZ + map.halfExtent - z - reach) * pixelsPerMetre;
  const across = reach * 2 * pixelsPerMetre;
  const size = context.canvas.width;
  context.drawImage(map.canvas, left, top, across, across, 0, 0, size, size);
}

/** Letters with a rim of paper round them, so they read over a wood. */
function write(context: Context, text: string, x: number, y: number, tall: number, colour: string) {
  context.font = `600 ${Math.round(tall)}px Georgia, serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = tall * 0.3;
  context.strokeStyle = PAPER;
  context.strokeText(text, x, y);
  context.fillStyle = colour;
  context.fillText(text, x, y);
}

/** The big map's arrow, in the middle, pointing the way the player faces. */
function drawArrow(context: Context, yaw: number): void {
  const size = context.canvas.width;
  context.save();
  context.translate(size / 2, size / 2);
  context.rotate(yaw);
  context.scale(size * 0.0068, size * 0.0068);
  const arrow = new Path2D("M0 -10 L7 8 L0 4 L-7 8 Z");
  context.lineWidth = 2.4;
  context.strokeStyle = PAPER;
  context.stroke(arrow);
  context.fillStyle = RED;
  context.fill(arrow);
  context.restore();
}
