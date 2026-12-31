import { StatsPanel } from "./StatsPanel";
import { InteractionPrompt } from "./InteractionPrompt";
import { FlyHint } from "./FlyHint";
import { WorldNotice } from "./WorldNotice";
import { MiniMap } from "./MiniMap";
import { BagScreen } from "./BagScreen";
import { BlackoutScreen } from "./BlackoutScreen";
import { HealthBar } from "./HealthBar";
import { Speech } from "./Speech";
import { Crosshair } from "./Crosshair";
import { FrostEdge } from "./FrostEdge";
import { Hotbar } from "./Hotbar";
import { PauseMenu } from "./PauseMenu";
import { StartFailure } from "./StartFailure";
import { WarmthBar } from "./WarmthBar";
import { WorldMap } from "./WorldMap";
import { sendCommand } from "./bridge";
import { useBagKeys } from "./useBagKeys";
import "./overlay.css";

/**
 * DOM layer above the canvas. It is pointer-transparent by default so clicks
 * reach the game; each interactive panel opts back in with pointer-events.
 */
export function Overlay() {
  useBagKeys();
  return (
    <div className="overlay">
      <FrostEdge />
      <div className="overlay__panel">
        <StatsPanel />
        {import.meta.env.DEV && (
          <button
            type="button"
            className="overlay__button"
            onClick={(event) => {
              sendCommand({ type: "toggle-inspector" });
              // Leaving focus here would let Space press it again.
              event.currentTarget.blur();
            }}
          >
            Inspector
          </button>
        )}
      </div>
      <InteractionPrompt />
      <FlyHint />
      <WorldNotice />
      <Speech />
      <MiniMap />
      <Crosshair />
      <WarmthBar />
      <HealthBar />
      <Hotbar />
      <BagScreen />
      <PauseMenu />
      <WorldMap />
      <BlackoutScreen />
      <StartFailure />
    </div>
  );
}
