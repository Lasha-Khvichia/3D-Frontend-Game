import type { Scene } from "@babylonjs/core/scene";
import type { World } from "../game/buildWorld";
import { chosenWorld } from "../game/chosenWorld";
import type { GameSave } from "../save/GameSave";
import { readSettings } from "../settings/settingsStore";
import { publishStats, readStats, subscribeToCommands } from "../ui/bridge";
import { showNotice } from "../ui/notices";
import { cleanName } from "./cleanName";
import { readCode, writeCode } from "./linkCodes";
import { ALONE, type OnlineStatus } from "./onlineStatus";
import { PeerLink } from "./PeerLink";
import { SharedPlay } from "./SharedPlay";

/** Milliseconds between a visit's end and our own world, so that the reason can be read. */
const HOME_AFTER = 5000;
const UNUSABLE = "Your browser could not use this code. Start again with a new invitation.";
const UNREACHED =
  "Your two computers could not reach each other. Try a new invitation, or another network.";

/**
 * Playing with one friend: the menu's Online section on one side, the link and the shared
 * world on the other. Whoever invites is the host, and the friend comes into their world.
 *
 * Alone it does nothing at all: no connection, no timer, and nothing in the step.
 */
export class OnlinePlay {
  private link: PeerLink | null = null;
  private play: SharedPlay | null = null;
  private hosts = false;
  private friend = "";
  private beating = 0;

  constructor(
    private readonly world: World,
    private readonly scene: Scene,
    private readonly save: GameSave,
  ) {
    subscribeToCommands((command) => {
      if (command.type === "online-invite") void this.invite();
      if (command.type === "online-answer") void this.answer(command.code);
      if (command.type === "online-accept") void this.accept(command.code);
      if (command.type === "online-end") this.leave();
    });
    // A closed tab says goodbye, or the friend would wait for it.
    window.addEventListener("pagehide", () => this.sayBye());
  }

  update(seconds: number): void {
    this.play?.update(seconds);
  }

  present(progress: number): void {
    this.play?.present(progress);
  }

  private async invite(): Promise<void> {
    if (this.link) return;
    this.hosts = true;
    this.tellMenu({ stage: "working", message: "" });
    const link = this.open();
    await this.show(link, "invited", "invite", () => link.invite());
  }

  private async answer(pasted: string): Promise<void> {
    const code = await readCode(pasted, "invite", chosenWorld());
    if (this.link) return;
    if (typeof code === "string") return this.tellMenu({ message: code });
    this.hosts = false;
    this.friend = code.name;
    this.tellMenu({ stage: "working", friend: code.name, message: "" });
    const link = this.open();
    await this.show(link, "answered", "reply", () => link.answer(code.sdp));
  }

  private async accept(pasted: string): Promise<void> {
    const code = await readCode(pasted, "reply", chosenWorld());
    const { link } = this;
    if (!link || !this.hosts || this.play) return;
    if (typeof code === "string") return this.tellMenu({ message: code });
    this.friend = code.name;
    this.tellMenu({ message: `Looking for ${code.name}…` });
    try {
      await link.accept(code.sdp);
    } catch {
      this.stop(UNUSABLE);
    }
  }

  /** Makes our code and shows it, unless the player has given up meanwhile. */
  private async show(
    link: PeerLink,
    stage: "invited" | "answered",
    kind: "invite" | "reply",
    describe: () => Promise<string>,
  ): Promise<void> {
    try {
      const sdp = await describe();
      const name = cleanName(readSettings().playerName);
      const code = await writeCode({ kind, sdp, name, world: chosenWorld() });
      if (this.link === link && !this.play) this.tellMenu({ stage, code });
    } catch {
      if (this.link === link) this.stop(UNUSABLE);
    }
  }

  private open(): PeerLink {
    const link: PeerLink = new PeerLink({
      opened: () => this.begin(link),
      moved: (text) => this.play?.moved(text),
      told: (text) => this.play?.told(text),
      ended: () => this.ended(link),
    });
    this.link = link;
    return link;
  }

  private begin(link: PeerLink): void {
    if (this.link !== link || this.play) return;
    const { friend, hosts } = this;
    this.play = new SharedPlay(this.world, this.scene, this.save, link, hosts, friend);
    this.beating = window.setInterval(() => this.play?.beat(), 1000);
    this.tellMenu({ stage: "together", code: "", friend, visiting: !hosts, message: "" });
    showNotice(hosts ? `${friend} has come to visit` : `You are in ${friend}'s world`, 6);
  }

  /** The menu's button, at any stage. */
  private leave(): void {
    this.sayBye();
    this.stop("");
  }

  private sayBye(): void {
    this.link?.tell(JSON.stringify({ type: "bye" }));
  }

  /** The link ended by itself: the friend left, or could not be reached. */
  private ended(link: PeerLink): void {
    if (this.link !== link) return;
    this.stop(this.play ? `${this.friend} is no longer here.` : UNREACHED);
  }

  private stop(message: string): void {
    const { link, play } = this;
    const wasVisiting = play !== null && !this.hosts;
    this.link = null;
    this.play = null;
    window.clearInterval(this.beating);
    link?.end();
    play?.dispose();
    publishStats({ online: { ...ALONE, visiting: wasVisiting, message } });
    if (play && message) showNotice(message, 6);
    // Their world is still all round us and our own is in the save: only a fresh page brings it back.
    if (wasVisiting) window.setTimeout(() => window.location.reload(), message ? HOME_AFTER : 0);
  }

  private tellMenu(patch: Partial<OnlineStatus>): void {
    publishStats({ online: { ...readStats().online, ...patch } });
  }
}
