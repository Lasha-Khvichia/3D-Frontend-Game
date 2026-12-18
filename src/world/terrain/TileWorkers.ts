import { buildGroundTile, type GroundTile } from "./buildGroundTile";
import { coarseSize, growCoarseRows, type CoarseGround } from "./coarseGround";
import type { LandPlan } from "./shapeGround";

/** A tile's place in the grid of tiles: column, then row. */
export type TilePlace = readonly [number, number];
type GrownTile = {
  readonly column: number;
  readonly row: number;
  readonly tile: GroundTile;
};

type GrowJob =
  | { readonly kind: "tile"; readonly column: number; readonly row: number }
  | { readonly kind: "coarse"; readonly fromRow: number; readonly toRow: number };
export type TileJob = { readonly kind: "plan"; readonly plan: LandPlan } | GrowJob;
export type TileAnswer =
  | ({ readonly kind: "tile" } & GrownTile)
  | { readonly kind: "coarse"; readonly fromRow: number; readonly heights: Float32Array };

/** The most workers the ground uses. More fight the page's own work for the processor. */
const MOST_WORKERS = 4;
/**
 * Coarse rows in one job: about 30 ms of work, so a tile asked for while the
 * coarse ground grows never waits long for a worker to come free.
 */
const COARSE_ROWS_A_JOB = 16;

/**
 * Workers that grow the ground from the land's plan, for the whole game: the
 * tiles needed at the start, the coarse 8 m ground of the whole world, and
 * later each tile the player comes near.
 *
 * Growing ground is all arithmetic on the plan, and no tile needs another,
 * so the work divides cleanly and the page keeps drawing meanwhile. Each
 * worker is given the plan once, then one job at a time: tiles before the
 * coarse ground, so the ground the player walks onto never queues behind it.
 * Without workers (an old browser, Node) or after one fails, the same work is
 * done on this thread and gives the same ground, to the bit.
 */
export class TileWorkers {
  private readonly workers: Worker[] = [];
  private readonly idle: Worker[] = [];
  private readonly tiles: GrowJob[] = [];
  private readonly rows: GrowJob[] = [];
  /** Jobs sent and not yet answered, by name, with everyone waiting on each. */
  private readonly waiting = new Map<
    string,
    { job: GrowJob; done: ((answer: TileAnswer) => void)[] }
  >();

  constructor(private readonly plan: LandPlan) {
    if (typeof Worker === "undefined") return;
    const cores = navigator.hardwareConcurrency || 2;
    const count = Math.max(1, Math.min(MOST_WORKERS, cores - 1));
    for (let index = 0; index < count; index += 1) {
      const worker = new Worker(new URL("./groundTile.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = (event: MessageEvent<TileAnswer>) => this.receive(worker, event.data);
      worker.onerror = (event) => this.fail(event.message);
      worker.postMessage({ kind: "plan", plan } satisfies TileJob);
      this.workers.push(worker);
      this.idle.push(worker);
    }
  }

  /** Grows these tiles and hands them back, all at once. */
  async growTiles(places: readonly TilePlace[]): Promise<GrownTile[]> {
    const answers = await Promise.all(
      places.map(([column, row]) => this.run({ kind: "tile", column, row })),
    );
    return answers.flatMap((answer) => (answer.kind === "tile" ? [answer] : []));
  }

  /** Grows the whole world's coarse ground. */
  async growCoarse(): Promise<CoarseGround> {
    const { columns, rows } = coarseSize(this.plan.extent);
    const heights = new Float32Array(columns * rows);
    const jobs: Promise<void>[] = [];
    for (let fromRow = 0; fromRow < rows; fromRow += COARSE_ROWS_A_JOB) {
      const toRow = Math.min(rows, fromRow + COARSE_ROWS_A_JOB);
      const job = this.run({ kind: "coarse", fromRow, toRow }).then((answer) => {
        if (answer.kind === "coarse") heights.set(answer.heights, fromRow * columns);
      });
      jobs.push(job);
    }
    await Promise.all(jobs);
    return { heights, columns, rows };
  }

  dispose(): void {
    for (const worker of this.workers) worker.terminate();
    this.workers.length = 0;
    this.idle.length = 0;
    this.tiles.length = 0;
    this.rows.length = 0;
  }

  private run(job: GrowJob): Promise<TileAnswer> {
    if (this.workers.length === 0) return Promise.resolve(this.growHere(job));
    const key = nameOf(job);
    return new Promise((resolve) => {
      const sent = this.waiting.get(key);
      if (sent) return void sent.done.push(resolve);
      this.waiting.set(key, { job, done: [resolve] });
      (job.kind === "tile" ? this.tiles : this.rows).push(job);
      this.dealOut();
    });
  }

  /** Gives every idle worker the next job: a tile if any is waiting. */
  private dealOut(): void {
    while (this.idle.length > 0) {
      const job = this.tiles.shift() ?? this.rows.shift();
      if (!job) return;
      this.idle.pop()!.postMessage(job);
    }
  }

  private receive(worker: Worker, answer: TileAnswer): void {
    this.idle.push(worker);
    this.dealOut();
    const key = nameOf(answer);
    const sent = this.waiting.get(key);
    this.waiting.delete(key);
    for (const done of sent?.done ?? []) done(answer);
  }

  /** A worker broke: everything it and the others owed is grown here instead. */
  private fail(message: string): void {
    console.warn(`Growing the ground on the page instead of in workers: ${message}`);
    this.dispose();
    const owed = [...this.waiting.values()];
    this.waiting.clear();
    for (const { job, done } of owed) {
      const answer = this.growHere(job);
      for (const each of done) each(answer);
    }
  }

  private growHere(job: GrowJob): TileAnswer {
    if (job.kind === "coarse") {
      const heights = growCoarseRows(this.plan, job.fromRow, job.toRow);
      return { kind: "coarse", fromRow: job.fromRow, heights };
    }
    const tile = buildGroundTile(job.column, job.row, this.plan);
    return { kind: "tile", column: job.column, row: job.row, tile };
  }
}

function nameOf(job: GrowJob | TileAnswer): string {
  return job.kind === "tile" ? `tile ${job.column},${job.row}` : `coarse ${job.fromRow}`;
}
