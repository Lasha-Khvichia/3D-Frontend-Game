import type { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import type { GroundQuality } from "../../../settings/gameSettings";
import { attachGroundDetail } from "./GroundDetailPlugin";
import { COLOUR_STRIP, RELIEF_STRIP } from "./groundLayers";
import { loadGroundStrip } from "./loadGroundStrip";

/**
 * The ground's textures, and how many of them are drawn: none (Off), the
 * scans' colour (Low), or their colour and relief (High).
 *
 * A strip is fetched the first time a quality needs it, and the ground is
 * drawn plain until every strip that quality needs has arrived: nothing waits
 * for them, and the shader changes once. Babylon keeps drawing with the old
 * shader while the new one compiles, so the ground never blinks out.
 *
 * Strips are never thrown away while the game runs, because the shader still
 * in use while another compiles may read them. A game started on Off never
 * fetches them at all.
 */
export class GroundDetail {
  colours: RawTexture2DArray | null = null;
  reliefs: RawTexture2DArray | null = null;
  /** Settles once every strip the current quality needs has arrived, or failed, and the ground has been told. */
  ready: Promise<void> = Promise.resolve();
  private quality: GroundQuality = "off";
  private readonly fetched = new Map<string, Promise<void>>();
  private readonly refresh: () => void;

  constructor(
    private readonly scene: Scene,
    material: StandardMaterial,
  ) {
    this.refresh = attachGroundDetail(material, this);
  }

  /** The scans' colour is drawn: Low or High, once its strip has arrived. */
  get drawsColour(): boolean {
    return this.quality !== "off" && this.colours !== null;
  }

  /** The scans' relief is drawn too: High, once both strips have arrived. */
  get drawsRelief(): boolean {
    return this.quality === "high" && this.drawsColour && this.reliefs !== null;
  }

  setQuality(quality: GroundQuality): void {
    if (quality === this.quality) return;
    this.quality = quality;
    const needed: Promise<void>[] = [];
    if (quality !== "off") needed.push(this.fetch(COLOUR_STRIP, (it) => (this.colours = it)));
    if (quality === "high") needed.push(this.fetch(RELIEF_STRIP, (it) => (this.reliefs = it)));
    this.ready = Promise.all(needed).then(this.refresh);
    // At once as well, for a quality that needs nothing new, such as Off.
    this.refresh();
  }

  dispose(): void {
    this.colours?.dispose();
    this.reliefs?.dispose();
  }

  private fetch(path: string, keep: (texture: RawTexture2DArray) => void): Promise<void> {
    let fetching = this.fetched.get(path);
    if (!fetching) {
      fetching = loadGroundStrip(this.scene, path).then(keep, (error: unknown) => {
        // The ground stays plain, which is how it looked before it had textures.
        console.warn(`Ground texture ${path} did not load; the ground stays plain.`, error);
      });
      this.fetched.set(path, fetching);
    }
    return fetching;
  }
}
