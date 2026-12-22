import type { InternalTexture } from "@babylonjs/core/Materials/Textures/internalTexture";
import type { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import type { Scene } from "@babylonjs/core/scene";

type Place = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

/**
 * Sending one block of a texture up to the GPU. Both engines can do it; only
 * the type they share leaves it out, so it is named here rather than cast away.
 */
type SendsBlocks = {
  updateTextureData(
    texture: InternalTexture,
    data: ArrayBufferView,
    left: number,
    top: number,
    width: number,
    height: number,
  ): void;
};

/** Sends up one block of a texture, never the whole of it for a small change. */
export function sendTextureBlock(
  scene: Scene,
  texture: RawTexture,
  data: ArrayBufferView,
  place: Place,
): void {
  const inner = texture.getInternalTexture();
  const engine = scene.getEngine() as unknown as Partial<SendsBlocks>;
  if (!inner || !engine.updateTextureData) return;
  const { left, top, width, height } = place;
  engine.updateTextureData(inner, data, left, top, width, height);
}
