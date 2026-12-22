import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { listenForMenuClicks } from "../audio/listenForMenuClicks";
import { readSettings } from "../settings/settingsStore";
import { followLoadingScreen } from "./followLoadingScreen";
import { Overlay } from "./Overlay";

let root: Root | null = null;

const menuLoudness = (): number => readSettings().soundVolume * readSettings().menuVolume;

export function mountOverlay(container: HTMLElement): void {
  // The loading screen is not React: it is in index.html, up before any script.
  followLoadingScreen();
  if (!root) listenForMenuClicks(container, menuLoudness);
  root ??= createRoot(container);
  root.render(
    <StrictMode>
      <Overlay />
    </StrictMode>,
  );
}

export function unmountOverlay(): void {
  root?.unmount();
  root = null;
}
