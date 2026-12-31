/**
 * A public server that tells each browser its own address as the internet sees it. It
 * is asked only when a player makes or answers an invitation, and learns nothing else.
 */
const FINDERS: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];
/** The longest to wait for this computer's addresses to be found. */
const GATHERS_FOR = 4000;
/** Between two knocks at a friend who has not opened yet. */
const KNOCKS_EVERY = 4000;

export type LinkListener = {
  opened(): void;
  /** Where the friend is. Sent often, and lost now and then. */
  moved(text: string): void;
  /** Something the friend did. Never lost, and in order. */
  told(text: string): void;
  ended(): void;
};

/**
 * One connection from this browser straight to the friend's, over UDP, encrypted, with no
 * server between them (WebRTC).
 *
 * A web page may not open a bare UDP socket; this is the way a browser gives it. Two
 * channels run over it. `moves` is UDP as it is: nothing is sent again, so a lost place
 * never holds up the next. `deeds` has what must arrive sent again until it does.
 */
export class PeerLink {
  private readonly peer = new RTCPeerConnection({ iceServers: FINDERS });
  private readonly moves: RTCDataChannel;
  private readonly deeds: RTCDataChannel;
  private knocking = 0;
  private hasOpened = false;
  private hasEnded = false;

  constructor(private readonly listener: LinkListener) {
    const { peer } = this;
    // Both sides make both channels, under numbers they agree on, so neither waits for the other.
    const loose = { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 };
    this.moves = peer.createDataChannel("moves", loose);
    this.deeds = peer.createDataChannel("deeds", { negotiated: true, id: 2 });
    this.moves.onmessage = ({ data }) => typeof data === "string" && listener.moved(data);
    this.deeds.onmessage = ({ data }) => typeof data === "string" && listener.told(data);
    this.deeds.onopen = () => {
      this.hasOpened = true;
      window.clearInterval(this.knocking);
      listener.opened();
    };
    this.deeds.onclose = () => this.end();
    peer.onconnectionstatechange = () => {
      // Before it has opened, whoever answered fails again and again until their reply is
      // pasted: that is waiting, not failing.
      const waits = this.knocking !== 0 && !this.hasOpened;
      if (peer.connectionState === "failed" && !waits) this.end();
    };
  }

  /** Starts an invitation, and answers with what the friend needs. */
  async invite(): Promise<string> {
    await this.peer.setLocalDescription(await this.peer.createOffer());
    return this.whenGathered();
  }

  /** Answers an invitation, and gives what has to go back. */
  async answer(sdp: string): Promise<string> {
    const { peer } = this;
    await peer.setRemoteDescription({ type: "offer", sdp });
    await peer.setLocalDescription(await peer.createAnswer());
    this.knock(sdp);
    return this.whenGathered();
  }

  /** The reply to our invitation: from here the two find each other. */
  async accept(sdp: string): Promise<void> {
    await this.peer.setRemoteDescription({ type: "answer", sdp });
  }

  sendMove(text: string): void {
    // One waiting already is newer than nothing: more would only arrive late.
    if (this.moves.readyState === "open" && this.moves.bufferedAmount === 0) this.moves.send(text);
  }

  tell(text: string): void {
    if (this.deeds.readyState === "open") this.deeds.send(text);
  }

  end(): void {
    if (this.hasEnded) return;
    this.hasEnded = true;
    window.clearInterval(this.knocking);
    this.peer.close();
    this.listener.ended();
  }

  /**
   * Tries the friend's addresses again and again. Their router lets us in only while we are
   * knocking, and a browser gives up after some seconds, long before a person has pasted a reply.
   */
  private knock(sdp: string): void {
    const addresses = sdp
      .split(/\r?\n/)
      .filter((line) => line.startsWith("a=candidate:"))
      .map((line) => ({ candidate: line.slice(2), sdpMid: "0", sdpMLineIndex: 0 }));
    this.knocking = window.setInterval(() => {
      for (const address of addresses) this.peer.addIceCandidate(address).catch(() => {});
    }, KNOCKS_EVERY);
  }

  private async whenGathered(): Promise<string> {
    const { peer } = this;
    await new Promise<void>((resolve) => {
      const check = (): void => {
        if (peer.iceGatheringState === "complete") resolve();
      };
      peer.addEventListener("icegatheringstatechange", check);
      window.setTimeout(resolve, GATHERS_FOR);
      check();
    });
    return peer.localDescription?.sdp ?? "";
  }
}
