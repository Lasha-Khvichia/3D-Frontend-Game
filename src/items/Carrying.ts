import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { BroomLean } from "../player/flight/BroomLean";
import { HeldItems } from "../player/hands/HeldItems";
import type { ShovelMoment, ShovelWork } from "../player/hands/ShovelWork";
import { slotAsked, type ItemKeys } from "../player/itemKeys";
import { publishStats, subscribeToCommands } from "../ui/bridge";
import type { SunGodRays } from "../world/SunGodRays";
import { Inventory } from "./Inventory";
import type { Stack } from "./slots";
import { toggleLantern } from "./toggleLantern";
import { topUpKit, type Kit } from "./topUpKit";

/**
 * What the player is carrying, and what is drawn in their hands.
 *
 * One owner for both, because every change to the slots is a change to what is
 * on screen. React is told only when something actually moves, never every
 * step: the bar and the bag are state, and state written at frame rate is the
 * one thing the bridge exists to prevent.
 */
export class Carrying {
  readonly inventory = new Inventory();
  private readonly held: HeldItems;
  private readonly stop: () => void;
  /** Everything from the starting kit that was ever handed over. */
  private given = new Set<string>();
  /** Whether the left button was pressed in this step. */
  clicked = false;

  constructor(scene: Scene, camera: TargetCamera, godRays: SunGodRays) {
    this.held = new HeldItems(scene, camera, godRays);
    this.stop = subscribeToCommands((command) => {
      if (command.type === "choose-slot") this.inventory.choose(command.slot);
      else if (command.type === "move-item") this.inventory.move(command.from, command.to);
      else return;
      this.publish();
    });
  }

  /** Gives what is new in the kit (`topUpKit`), and tells the overlay. */
  topUp(kit: Kit): void {
    topUpKit(this.inventory, kit, this.given);
    this.publish();
  }

  /** What the main hand holds, by name, or undefined. */
  get inHand(): string | undefined {
    return this.inventory.mainHand?.id;
  }

  /** Whether there is one of these anywhere on the player. */
  has(id: string): boolean {
    return this.inventory.countOf(id) > 0;
  }

  /** Puts a harvest away. False, and nothing changes, if the bag has no room for all of it. */
  stow(things: readonly { readonly id: string; readonly count: number }[]): boolean {
    const fits = this.inventory.addAll(things);
    if (fits) this.publish();
    return fits;
  }

  /** Uses up some of what is in hand. With `turnsInto`, the last of it leaves that behind. */
  useUp(count = 1, turnsInto?: string): void {
    const last = (this.inventory.mainHand?.count ?? 0) <= count;
    if (last && turnsInto) this.inventory.turnHeldInto(turnsInto);
    else this.inventory.useUp(count);
    this.publish();
  }

  turnHeldInto(id: string, count: number): void {
    this.inventory.turnHeldInto(id, count);
    this.publish();
  }

  /** The hand dips to the work and comes back: sowing, pouring, cutting, hoeing. */
  dip(): void {
    this.held.dip.start();
  }

  get holdingShovel(): boolean {
    return this.inventory.mainHand?.id === "shovel";
  }

  /** The shovel's work, and what it did in this step (`shovelSnow`). */
  get shovel(): ShovelWork {
    return this.held.shovelWork;
  }

  get shovelMoment(): ShovelMoment {
    return this.held.shovelMoment;
  }

  /** Whether the sword began a swing in this step. */
  get swordSwung(): boolean {
    return this.held.swordSwung;
  }

  /**
   * Where the carried lantern hangs, or null when none is out.
   *
   * The same three places `restPlaces` draws it in: the left hand, the bar, or
   * the belt. Light and lantern must agree, or one shows without the other.
   */
  get lanternAt(): Vector3 | null {
    const { offHand, mainHand, belt } = this.inventory;
    return [offHand, mainHand, belt].some((held) => held?.id === "lantern")
      ? this.held.lampPlace
      : null;
  }

  get flame() {
    return this.held.flame;
  }

  /** True on the one step a swung sword bites. On the broom both hands are on it. */
  update(seconds: number, keys: ItemKeys, walkShare: number, flying: boolean): boolean {
    const next = slotAsked(this.inventory.chosenSlot, keys);
    if (next !== this.inventory.chosenSlot) {
      this.inventory.choose(next);
      this.publish();
    }
    if (keys.lantern && toggleLantern(this.inventory)) this.publish();
    this.clicked = keys.attack;
    return this.held.update(seconds, this.inventory, walkShare, keys.attack, flying);
  }

  /** Once per drawn frame: the waist stays level as you look about, and the broom lies as it flies. */
  present(progress: number, lean: BroomLean): void {
    this.held.present(progress, lean);
  }

  /** Every slot, which one is chosen, and what the kit has given so far, for the save. */
  get saved(): { slots: readonly Stack[]; chosen: number; given: readonly string[] } {
    const { chosenSlot } = this.inventory;
    return { slots: this.inventory.toArray(), chosen: chosenSlot, given: [...this.given] };
  }

  restore(slots: readonly Stack[], chosen: number, given: readonly string[]): void {
    this.inventory.restore(slots, chosen);
    this.given = new Set(given);
    this.publish();
  }

  dispose(): void {
    this.stop();
  }

  private publish(): void {
    publishStats({
      inventory: this.inventory.toArray(),
      chosenSlot: this.inventory.chosenSlot,
    });
  }
}
