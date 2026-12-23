/** The same trick the grass uses: a repeatable number, 0 to 1, from a square of ground. */
export function squareHash(cellX: number, cellZ: number, salt = 0): number {
  let value = Math.imul(cellX | 0, 0x27d4eb2d) ^ Math.imul(cellZ | 0, 0x165667b1) ^ (0x51ab + salt);
  value = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d);
  value = Math.imul(value ^ (value >>> 12), 0x297a2d39);
  return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
}
