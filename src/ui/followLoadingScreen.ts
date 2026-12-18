import { readStats, subscribeToStats } from "./bridge";
import { CONTROLS } from "./controlsList";

/** How long the screen takes to fade; `transition` on `.loading` in loading.css. */
const FADE_MS = 700;

/**
 * Keeps the loading screen up to date from the game's stats, and takes it
 * away once the world is ready, or once the game has said it cannot start.
 *
 * The screen itself is plain HTML in index.html with its own stylesheet, so
 * it is drawn at the first paint, before any script has loaded. Its day turns
 * by CSS on transform and opacity only, which the browser runs off the main
 * thread: it keeps moving while the world is built and no script can run.
 *
 * An error while loading is said on the screen: otherwise it would sit on
 * its last stage for ever, which looks exactly like a slow load.
 */
export function followLoadingScreen(): void {
  const screen = document.getElementById("loading-screen");
  if (!screen) return;
  const stage = screen.querySelector(".loading__stage-text");
  const fill = screen.querySelector<HTMLElement>(".loading__fill");
  showTip(screen.querySelector(".loading__tip"));

  const sayError = (error: unknown): void => {
    // Only the game's own errors: a browser notice such as a ResizeObserver
    // loop, or a script from elsewhere, carries no Error.
    if (!(error instanceof Error) || !stage) return;
    stage.textContent = `Something went wrong: ${error.message}. If this stays, reload the page.`;
    screen.classList.add("loading--error");
  };
  const onError = (event: ErrorEvent): void => sayError(event.error);
  const onRejection = (event: PromiseRejectionEvent): void => sayError(event.reason);
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);

  const follow = (): void => {
    const { loading, startFailure } = readStats();
    if (loading.done || startFailure) {
      stopFollowing();
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      close(screen);
      return;
    }
    if (screen.classList.contains("loading--error")) return;
    if (stage && stage.textContent !== loading.stage) stage.textContent = loading.stage;
    fill?.style.setProperty("transform", `scaleX(${loading.share})`);
  };
  const stopFollowing = subscribeToStats(follow);
  follow();
}

/** Fades the screen out, then takes it out of the page so nothing in it runs during play. */
function close(screen: HTMLElement): void {
  screen.classList.add("loading--done");
  window.setTimeout(() => screen.remove(), FADE_MS + 50);
}

/** One key, picked at random, and what it does. */
function showTip(tip: Element | null): void {
  const control = CONTROLS[Math.floor(Math.random() * CONTROLS.length)];
  if (!tip || !control) return;
  const keys = document.createElement("kbd");
  keys.textContent = control.keys;
  tip.replaceChildren(keys, control.does);
}
