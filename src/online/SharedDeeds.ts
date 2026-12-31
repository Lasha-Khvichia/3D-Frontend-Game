import type { World } from "../game/buildWorld";
import { fireSection } from "../save/sections/fireSection";
import { weatherSection } from "../save/sections/weatherSection";
import type { Sown } from "../world/farm/crops/CropField";
import { tilledKeys } from "../world/farm/tilledField";
import type { OpeningState } from "../world/openings/OpeningState";
import type { FriendMessage } from "./friendMessages";

/** Squares of field sent in one message: a big farm goes over in pieces. */
const SQUARES = 400;

const asText = ({ kind, sownAt, watered }: Sown): string => `${kind} ${sownAt} ${watered.join()}`;

/**
 * What has been done to the world that the clock cannot work out, kept the same in both
 * games: the field and what grows in it, the fires, the doors and shutters, and the
 * weather the host's menu holds.
 *
 * Nothing in the game reports its deeds here. The world is compared with how it was last
 * known to be, and what is different is what somebody here did since.
 */
export class SharedDeeds {
  private spells = "";
  private fires = "";
  private openings: readonly OpeningState[] = [];
  private tilled = new Set<number>();
  private readonly sown = new Map<number, string>();
  /** The field's own count of changes: a big one is only compared when something in it is new. */
  private seen = Number.NaN;

  constructor(private readonly world: World) {
    this.spells = JSON.stringify(world.weather.heldSpells);
    this.fires = world.fires.out.join();
    this.openings = world.openings.left;
  }

  /** What was done here since the last call, ready to be told. */
  changes(): FriendMessage[] {
    return [...this.weather(), ...this.hearths(), ...this.doors(), ...this.field()];
  }

  /** Takes over what the friend did, and does not tell it back to them. */
  apply(message: FriendMessage): void {
    const { world } = this;
    if (message.type === "weather") {
      weatherSection.restore(world, { spells: message.spells });
    } else if (message.type === "fires") {
      const out = new Set(message.out);
      for (const hearth of world.fires.hearths) {
        if (hearth.isLit === out.has(hearth.houseName)) world.fires.tend(hearth);
      }
    } else if (message.type === "openings") {
      for (const { index, open, locked } of message.openings) {
        world.openings.leaveAs(index, { open, locked });
      }
    } else if (message.type === "field") {
      world.farming.breakSquares(message.tilled, world.eye);
      for (const square of message.taken) world.crops.take(square);
      for (const sown of message.sown) world.crops.setDown(sown);
    }
    this.changes();
  }

  private weather(): FriendMessage[] {
    const spells = this.world.weather.heldSpells;
    const text = JSON.stringify(spells);
    if (text === this.spells) return [];
    this.spells = text;
    return [{ type: "weather", spells }];
  }

  private hearths(): FriendMessage[] {
    const { out } = this.world.fires;
    if (out.join() === this.fires) return [];
    this.fires = out.join();
    return fireSection.fits({ out }) ? [{ type: "fires", out }] : [];
  }

  private doors(): FriendMessage[] {
    const before = this.openings;
    const now = this.world.openings.left;
    this.openings = now;
    const openings = now
      .map((state, index) => ({ ...state, index }))
      .filter(({ open, locked }, i) => open !== before[i]?.open || locked !== before[i]?.locked);
    return openings.length > 0 ? [{ type: "openings", openings }] : [];
  }

  private field(): FriendMessage[] {
    const { crops } = this.world;
    const keys = tilledKeys();
    if (crops.changes === this.seen && keys.length === this.tilled.size) return [];
    this.seen = crops.changes;
    const tilled = keys.filter((key) => !this.tilled.has(key));
    this.tilled = new Set(keys);
    const all = crops.toSave();
    const sown = all.filter((one) => this.sown.get(one.square) !== asText(one));
    const standing = new Set(all.map(({ square }) => square));
    const taken = [...this.sown.keys()].filter((square) => !standing.has(square));
    for (const square of taken) this.sown.delete(square);
    for (const one of sown) this.sown.set(one.square, asText(one));
    const pieces = Math.ceil(Math.max(tilled.length, sown.length, taken.length) / SQUARES);
    return Array.from({ length: pieces }, (_, piece) => {
      const part = <T>(list: readonly T[]) => list.slice(piece * SQUARES, (piece + 1) * SQUARES);
      return { type: "field", tilled: part(tilled), sown: part(sown), taken: part(taken) };
    });
  }
}
