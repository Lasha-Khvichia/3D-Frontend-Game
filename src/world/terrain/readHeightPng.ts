/** A height map as it was stored: one 16-bit value per pixel, rows from the top (north). */
export type HeightPng = {
  readonly width: number;
  readonly height: number;
  readonly values: Uint16Array;
};

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

/**
 * Reads a 16-bit greyscale PNG, the format Blender and terrain tools write
 * height maps in, into its raw values.
 *
 * Not through an image element or `createImageBitmap`: browsers decode a PNG
 * to 8 bits a channel for drawing, which keeps one step in 256 and turns a
 * hillside into terraces. So the file is read here: its chunks, its pixels
 * inflated by the browser's own `DecompressionStream`, then each row
 * unfiltered. Anything but plain 16-bit greyscale is refused by name.
 */
export async function readHeightPng(bytes: ArrayBuffer): Promise<HeightPng> {
  const view = new DataView(bytes);
  const data = new Uint8Array(bytes);
  if (SIGNATURE.some((byte, index) => data[index] !== byte)) throw new Error("Not a PNG file.");
  let width = 0;
  let height = 0;
  const packed: Uint8Array<ArrayBuffer>[] = [];
  for (let at = 8; at + 8 <= data.length;) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...data.subarray(at + 4, at + 8));
    const body = data.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = view.getUint32(at + 8);
      height = view.getUint32(at + 12);
      const [depth, colour, , , interlace] = body.subarray(8, 13);
      if (depth !== 16 || colour !== 0 || interlace !== 0) {
        throw new Error("A height map must be a 16-bit greyscale PNG, not interlaced.");
      }
    }
    if (type === "IDAT") packed.push(body);
    if (type === "IEND") break;
    at += length + 12;
  }
  const stream = new Blob(packed).stream().pipeThrough(new DecompressionStream("deflate"));
  const rows = new Uint8Array(await new Response(stream).arrayBuffer());
  return { width, height, values: unfilter(rows, width, height) };
}

/** Undoes the per-row filters PNG compresses with, two bytes to a pixel. */
function unfilter(rows: Uint8Array, width: number, height: number): Uint16Array {
  const stride = width * 2;
  if (rows.length < height * (stride + 1)) throw new Error("The height map is cut short.");
  const pixels = new Uint8Array(height * stride);
  for (let row = 0; row < height; row += 1) {
    const filter = rows[row * (stride + 1)];
    const from = row * (stride + 1) + 1;
    const to = row * stride;
    for (let x = 0; x < stride; x += 1) {
      const left = x >= 2 ? pixels[to + x - 2]! : 0;
      const up = row > 0 ? pixels[to - stride + x]! : 0;
      const corner = x >= 2 && row > 0 ? pixels[to - stride + x - 2]! : 0;
      pixels[to + x] = (rows[from + x]! + predict(filter, left, up, corner)) & 255;
    }
  }
  const values = new Uint16Array(width * height);
  for (let index = 0; index < values.length; index += 1) {
    values[index] = (pixels[index * 2]! << 8) | pixels[index * 2 + 1]!;
  }
  return values;
}

function predict(filter: number | undefined, left: number, up: number, corner: number): number {
  switch (filter) {
    case 0:
      return 0;
    case 1:
      return left;
    case 2:
      return up;
    case 3:
      return (left + up) >> 1;
    case 4: {
      const guess = left + up - corner;
      const fromLeft = Math.abs(guess - left);
      const fromUp = Math.abs(guess - up);
      const fromCorner = Math.abs(guess - corner);
      if (fromLeft <= fromUp && fromLeft <= fromCorner) return left;
      return fromUp <= fromCorner ? up : corner;
    }
    default:
      throw new Error(`The height map has a row filter PNG does not define: ${filter}.`);
  }
}
