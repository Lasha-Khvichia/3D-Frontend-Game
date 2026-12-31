/**
 * Which blocks of a grass patch still stand on ground the patch has left, the
 * nearest to its middle first.
 *
 * A block has one place in the patch for every place in the world, so sliding
 * the patch moves only the blocks that fell off one side round to the other.
 * They are moved a few a step, within a budget, and until then stand where
 * they were, out past the reach the blades are drawn to.
 */
export class GrassMoves {
  /** The world block each block of the patch stands on now. */
  private readonly standsX: Int32Array;
  private readonly standsZ: Int32Array;
  private readonly away: Float32Array;
  /** Blocks to move, the nearest last. */
  private readonly due: number[] = [];
  private firstX = 0;
  private firstZ = 0;

  /** The patch starts out standing with its first corner on world block 0, 0. */
  constructor(private readonly blocksPerSide: number) {
    const blocks = blocksPerSide * blocksPerSide;
    this.standsX = Int32Array.from({ length: blocks }, (_, block) => block % blocksPerSide);
    this.standsZ = Int32Array.from({ length: blocks }, (_, block) =>
      Math.floor(block / blocksPerSide),
    );
    this.away = new Float32Array(blocks);
  }

  /** The patch now begins at this world block: works out what has to move. */
  slideTo(firstX: number, firstZ: number): void {
    this.firstX = firstX;
    this.firstZ = firstZ;
    this.due.length = 0;
    const middle = (this.blocksPerSide - 1) / 2;
    for (let block = 0; block < this.away.length; block += 1) {
      const [x, z] = [this.wantedX(block), this.wantedZ(block)];
      if (this.standsX[block] === x && this.standsZ[block] === z) continue;
      this.away[block] = Math.hypot(x - firstX - middle, z - firstZ - middle);
      this.due.push(block);
    }
    this.due.sort((a, b) => this.away[b]! - this.away[a]!);
  }

  /** The next block to move, counted as moved; null when all of them stand where they should. */
  next(): number | null {
    const block = this.due.pop();
    if (block === undefined) return null;
    this.standsX[block] = this.wantedX(block);
    this.standsZ[block] = this.wantedZ(block);
    return block;
  }

  private wantedX(block: number): number {
    return this.firstX + this.wrap((block % this.blocksPerSide) - this.firstX);
  }

  private wantedZ(block: number): number {
    return this.firstZ + this.wrap(Math.floor(block / this.blocksPerSide) - this.firstZ);
  }

  private wrap(blocks: number): number {
    return ((blocks % this.blocksPerSide) + this.blocksPerSide) % this.blocksPerSide;
  }
}
