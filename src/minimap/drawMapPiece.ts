import type { FriendPlace } from "../online/friendPlace";
import type { WorldMapPicture } from "../world/map/paintWorldMap";

/** The sheet's own colour, for what lies past its edge and until the map is painted. */
const PAPER = "rgb(222 205 166)";
const INK = "rgb(66 44 26)";
/** The arrow on the big map (`.world-map__you`). */
const RED = "rgb(170 36 28)";
/** The friend you play with; the same on the big map. */
const BLUE = "rgb(32 84 150)";
/** Share of the way to the edge at which a friend who is off the map is shown. */
const RIM = 0.88;

/**
 * Fills the mini-map's canvas with the piece of the world map round the player, `reach`
 * metres each way: the names of the settlements, an N for north, and an arrow for them.
 */
export function drawMapPiece(
  canvas: HTMLCanvasElement,
  map: WorldMapPicture | null,
  you: { readonly x: number; readonly z: number; readonly yaw: number },
  reach: number,
  friend: FriendPlace,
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
  if (friend.isHere) {
    const [east, north] = [(friend.x - you.x) / reach, (friend.z - you.z) / reach];
    // Too far for this map: on its rim, in the right direction.
    const held = Math.min(1, RIM / Math.max(Math.abs(east), Math.abs(north), RIM));
    drawArrow(context, friend.yaw, BLUE, east * held, north * held);
  }
  drawArrow(context, you.yaw, RED, 0, 0);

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

/** The big map's arrow, the way somebody faces: `east` and `north` go from -1 to 1 over the map. */
function drawArrow(context: Context, yaw: number, colour: string, east: number, north: number) {
  const size = context.canvas.width;
  context.save();
  context.translate((size / 2) * (1 + east), (size / 2) * (1 - north));
  context.rotate(yaw);
  context.scale(size * 0.0068, size * 0.0068);
  const arrow = new Path2D("M0 -10 L7 8 L0 4 L-7 8 Z");
  context.lineWidth = 2.4;
  context.strokeStyle = PAPER;
  context.stroke(arrow);
  context.fillStyle = colour;
  context.fill(arrow);
  context.restore();
}
