import { decodeGroundStrip, type StripAnswer, type StripRequest } from "./decodeGroundStrip";

type WorkerScope = {
  onmessage: ((event: MessageEvent<StripRequest>) => void) | null;
  postMessage(message: StripAnswer, transfer: Transferable[]): void;
};

// Seconds of decoding and averaging, kept off the thread that draws frames.
const scope = self as unknown as WorkerScope;
scope.onmessage = (event) => {
  const { url, allLevels } = event.data;
  decodeGroundStrip(url, allLevels).then(
    (strip) =>
      scope.postMessage(
        { strip },
        strip.levels.map((level) => level.buffer),
      ),
    (error: unknown) => scope.postMessage({ error: String(error) }, []),
  );
};
