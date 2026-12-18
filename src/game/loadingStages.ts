import { publishStats, readStats } from "../ui/bridge";

/**
 * What the loading screen says at each step of the boot, in order, and how far
 * along its bar that step begins. The shares are measured time (README,
 * "Loading"): building the world is about two fifths of a load, and the
 * graphics card building about a hundred shaders for the first view the rest.
 * That last part holds up the whole page, so the bar cannot move during it;
 * the stage is named the way players know from other games.
 */
const STAGES = {
  engine: { stage: "Waking the world", share: 0.02 },
  land: { stage: "Raising the island", share: 0.05 },
  village: { stage: "Building the village", share: 0.12 },
  woods: { stage: "Planting the woods", share: 0.17 },
  life: { stage: "Waking the weather", share: 0.25 },
  place: { stage: "Finding where you stood", share: 0.27 },
  arrivals: { stage: "Laying the ground", share: 0.31 },
  view: { stage: "Compiling shaders", share: 0.36 },
} as const;

/** Where the bar stands within the last stage: every material compiled, then the view drawn every way. */
export const VIEW_SHARES = { compiled: 0.38, drawn: 0.42 } as const;

type LoadingStage = keyof typeof STAGES;

/**
 * Shows a stage on the loading screen, then lets the page paint it before the
 * work it names begins. Building the world holds the page for a second or
 * more at a time; without the pause the screen would skip from the first
 * stage to the last.
 */
export async function enterStage(name: LoadingStage): Promise<void> {
  publishStats({ loading: { ...STAGES[name], done: false } });
  await nextPaint();
}

/** Moves the bar on within the stage shown, without waiting for a paint. */
export function showProgress(share: number): void {
  const { stage } = readStats().loading;
  publishStats({ loading: { stage, share, done: false } });
}

/** Takes the loading screen away: the world is built, arrived and drawn. */
export function finishLoading(): void {
  publishStats({ loading: { stage: "Ready", share: 1, done: true } });
}

/**
 * Resolves after the page has painted once. A hidden tab paints nothing, so
 * there it resolves at once rather than holding the load until it is shown.
 */
function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    if (document.hidden) {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => resolve();
      channel.port2.postMessage(null);
      return;
    }
    requestAnimationFrame(() => setTimeout(resolve, 0));
  });
}
