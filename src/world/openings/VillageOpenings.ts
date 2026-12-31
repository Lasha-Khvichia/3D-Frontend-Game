import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { House } from "../houses/buildHouse";
import type { PlacedOpening } from "../houses/placeOpenings";
import { Door } from "./Door";
import { hangDoor, hangShutters } from "./hangOpenings";
import type { OpeningState } from "./OpeningState";
import { ShutteredWindow } from "./ShutteredWindow";

export type OpeningKeys = {
  /** The key that opens shutters. */
  readonly open: boolean;
  /** The key that bars a door or bolts a window. */
  readonly lock: boolean;
};

/** What is heard of them: a door opening or falling shut, shutters, and what locks each. */
export type OpeningSound = "door" | "shut" | "shutter" | "bar" | "bolt";
type OpeningListener = (what: OpeningSound, at: Vector3) => void;

/**
 * Every door and shutter in the village, and the one place they are worked.
 *
 * Doors need no key at all: walking into one opens it. The keys are only for
 * the things a body cannot do, which is barring a door and bolting a window.
 */
export class VillageOpenings {
  readonly doors: Door[] = [];
  readonly windows: ShutteredWindow[] = [];
  private listener: OpeningListener | null = null;

  constructor(scene: Scene, houses: readonly House[]) {
    const materials = {
      door: createMaterial(scene, "oak", new Color3(0.33, 0.22, 0.13)),
      ironwork: createMaterial(scene, "ironwork", new Color3(0.21, 0.16, 0.12)),
    };

    for (const house of houses) {
      for (const opening of house.openings) {
        if (opening.kind === "door") this.doors.push(hangDoor(scene, opening, materials));
        else this.windows.push(hangShutters(scene, opening, materials));
      }
    }
  }

  /** Doors are worth a shadow each. A hundred shutters are not. */
  get shadowCasters(): AbstractMesh[] {
    return this.doors.map((door) => door.panel);
  }

  /** Flat against walls that already block the light, so they occlude nothing. */
  get occlusionSkips(): AbstractMesh[] {
    return [...this.doors.map((d) => d.panel), ...this.windows.flatMap((w) => w.panels)];
  }

  /** Tells `listener` whenever one of them makes a sound, and where. */
  onSound(listener: OpeningListener): void {
    this.listener = listener;
  }

  /** Returns the line to show the player, or an empty string for nothing near. */
  update(seconds: number, player: Vector3, keys: OpeningKeys): string {
    for (const door of this.doors) this.heard(door.update(seconds), "shut", door);
    for (const window of this.windows) window.update(seconds);

    for (const door of this.doors) this.heard(door.pushFrom(player), "door", door);

    const door = this.doors.find((candidate) => candidate.isInReach(player));
    if (door) {
      if (keys.lock) this.heard(door.toggleBar(player), "bar", door);
      return doorPrompt(door, player);
    }

    const window = this.windows.find((candidate) => candidate.isInReach(player));
    if (!window) return "";
    if (keys.open) this.heard(window.toggleOpen(player), "shutter", window);
    if (keys.lock) this.heard(window.toggleLatch(player), "bolt", window);
    return windowPrompt(window);
  }

  /**
   * Somebody other than the player at a door: pushing it open, or dropping or
   * lifting its bar. True if it did anything.
   */
  use(door: Door, what: "push" | "bar", by: Vector3): boolean {
    const done = what === "push" ? door.pushFrom(by) : door.toggleBar(by);
    this.heard(done, what === "push" ? "door" : "bar", door);
    return done;
  }

  /** How every door, and then every pair of shutters, is left. A place in this list is the same in every game. */
  get left(): readonly OpeningState[] {
    return [...this.doors, ...this.windows].map((each) => each.leftAs);
  }

  /** Leaves the one at a place in that list as somebody in another game left it, and is heard doing it. */
  leaveAs(index: number, state: OpeningState): void {
    const door = this.doors[index];
    if (door) return this.heard(door.leaveAs(state), "door", door);
    const window = this.windows[index - this.doors.length];
    if (window) this.heard(window.leaveAs(state), "shutter", window);
  }

  private heard(happened: boolean, what: OpeningSound, at: { opening: PlacedOpening }): void {
    if (happened) this.listener?.(what, at.opening.centre);
  }
}

function doorPrompt(door: Door, player: Vector3): string {
  if (!door.canBarFrom(player)) return door.isBarred ? "Barred from the inside" : "";
  return door.isBarred ? "F  lift the bar" : "F  bar the door";
}

function windowPrompt(window: ShutteredWindow): string {
  if (window.isLocked) return "F  unbolt the shutters";
  return `${window.isOpen ? "E  close" : "E  open"} the shutters    F  bolt them`;
}

function createMaterial(scene: Scene, name: string, colour: Color3): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = colour;
  material.specularColor = Color3.Black();
  return material;
}
