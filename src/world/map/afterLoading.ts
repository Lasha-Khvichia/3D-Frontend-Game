import { readStats, subscribeToStats } from "../../ui/bridge";

/** Settles when the loading screen has gone. */
export function afterLoading(): Promise<void> {
  return new Promise((resolve) => {
    if (readStats().loading.done) {
      resolve();
      return;
    }
    const stop = subscribeToStats(() => {
      if (!readStats().loading.done) return;
      stop();
      resolve();
    });
  });
}
