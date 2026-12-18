import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { followLoadingScreen } from "./followLoadingScreen";
import { Overlay } from "./Overlay";

let root: Root | null = null;

export function mountOverlay(container: HTMLElement): void {
  // The loading screen is not React: it is in index.html, up before any script.
  followLoadingScreen();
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
