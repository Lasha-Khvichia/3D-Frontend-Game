import { sendCommand } from "./bridge";
import { CodeToGive } from "./CodeToGive";
import { CodeToPaste } from "./CodeToPaste";
import { EndOnline } from "./EndOnline";
import { StartOnline } from "./StartOnline";
import { useGameStats } from "./useGameStats";

/** Playing with one friend: two codes, sent by any chat, join the two games. */
export function OnlineSettings() {
  const { online } = useGameStats();
  const { stage, friend, code, message, visiting } = online;
  return (
    <>
      {stage === "alone" && <StartOnline />}
      {stage === "working" && <p className="online__words">Making your code…</p>}
      {stage === "invited" && (
        <>
          <CodeToGive label="1. Send this invitation to your friend" code={code} />
          <CodeToPaste
            label="2. Paste the reply your friend sends back"
            button="Connect"
            onCode={(reply) => sendCommand({ type: "online-accept", code: reply })}
          />
          <EndOnline words="Cancel" />
        </>
      )}
      {stage === "answered" && (
        <>
          <CodeToGive label={`Send this reply back to ${friend}`} code={code} />
          <p className="online__words">You join as soon as {friend} pastes it. Keep this open.</p>
          <EndOnline words="Cancel" />
        </>
      )}
      {stage === "together" && (
        <>
          <p className="online__words">
            {visiting
              ? `You are in ${friend}'s world. Your own is saved and waits for you.`
              : `${friend} is in your world.`}
          </p>
          <EndOnline words={visiting ? "Go home" : "End the visit"} />
        </>
      )}
      {message && <p className="menu__refused">{message}</p>}
    </>
  );
}
