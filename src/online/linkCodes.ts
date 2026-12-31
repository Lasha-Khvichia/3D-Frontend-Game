import { isPlainObject } from "../save/shapeChecks";
import { cleanName } from "./cleanName";

/** Raised whenever two builds could no longer play together: what they say to each other changed. */
const PROTOCOL = 1;
const MARK = `EMBER${PROTOCOL}-`;
/** Far longer than any real code, and the most a code may unpack to: it comes from outside. */
const LONGEST = 20_000;
const MOST_BYTES = 60_000;

/** What one player hands the other, by any chat: how their browser can be reached, and who they are. */
export type LinkCode = {
  readonly kind: "invite" | "reply";
  /** The browser's own description of the connection (SDP). */
  readonly sdp: string;
  readonly name: string;
  /** Which map they are on: two maps cannot be one world. */
  readonly world: string;
};

/** Packs a code small enough for one chat message. */
export async function writeCode(code: LinkCode): Promise<string> {
  const text = new Blob([JSON.stringify(code)]).stream();
  const packed = text.pipeThrough(new CompressionStream("deflate-raw"));
  const bytes = new Uint8Array(await new Response(packed).arrayBuffer());
  const letters = btoa(String.fromCharCode(...bytes));
  return MARK + letters.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** Reads a pasted code, or says in words why it cannot be used. */
export async function readCode(
  pasted: string,
  kind: LinkCode["kind"],
  world: string,
): Promise<LinkCode | string> {
  // A chat may break a long line, or put a space at its end.
  const text = pasted.replace(/\s+/g, "");
  if (/^EMBER\d+-/.test(text) && !text.startsWith(MARK)) {
    return "Your two games are not the same version. Load the newest one on both computers.";
  }
  const code = text.length <= LONGEST ? await unpack(text) : null;
  if (!code) return "This is not a whole code. Copy it again, from the first letter to the last.";
  if (code.kind !== kind) {
    return kind === "invite"
      ? "This is a reply, not an invitation. Paste it where you made your invitation."
      : "This is an invitation, not the reply to yours. Ask your friend for their reply code.";
  }
  if (code.world !== world) return "You are on two different maps. Open the same one on both.";
  return code;
}

async function unpack(text: string): Promise<LinkCode | null> {
  if (!text.startsWith(MARK)) return null;
  try {
    const letters = text.slice(MARK.length).replaceAll("-", "+").replaceAll("_", "/");
    const bytes = Uint8Array.from(atob(letters), (letter) => letter.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    const data: unknown = JSON.parse(await textOf(stream));
    if (!isPlainObject(data)) return null;
    const { kind, sdp, name, world } = data;
    if (kind !== "invite" && kind !== "reply") return null;
    if (typeof sdp !== "string" || typeof name !== "string" || typeof world !== "string") {
      return null;
    }
    return { kind, sdp, name: cleanName(name), world };
  } catch {
    return null;
  }
}

/** The whole stream as text, given up on once it is longer than any code can be. */
async function textOf(stream: ReadableStream<Uint8Array<ArrayBuffer>>): Promise<string> {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let bytes = 0;
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return new Blob(parts).text();
    bytes += value.length;
    if (bytes > MOST_BYTES) throw new Error("Too long for a code");
    parts.push(value);
  }
}
