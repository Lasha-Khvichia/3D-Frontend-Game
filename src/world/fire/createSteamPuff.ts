import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
import { FINE_DETAIL_LAYER } from "../fineDetailLayer";

const PUFF = 34;

/**
 * The grey puff a fire gives as it is put out: one system for every hearth,
 * because only one can be put out at a time. The same kind of particle as the
 * smoke over the chimneys, so the first puff builds no shader.
 */
export function createSteamPuff(scene: Scene, texture: Texture): ParticleSystem {
  const steam = new ParticleSystem("steam-puff", PUFF * 2, scene);
  steam.particleTexture = texture;
  steam.emitter = new Vector3();
  steam.minEmitBox = new Vector3(-0.28, 0, -0.12);
  steam.maxEmitBox = new Vector3(0.28, 0.12, 0.12);
  steam.color1 = new Color4(0.62, 0.6, 0.58, 0.26);
  steam.color2 = new Color4(0.45, 0.44, 0.43, 0.16);
  steam.colorDead = new Color4(0.4, 0.4, 0.4, 0);
  steam.minSize = 0.14;
  steam.maxSize = 0.3;
  steam.addSizeGradient(0, 0.4);
  steam.addSizeGradient(1, 1.9);
  steam.minLifeTime = 0.9;
  steam.maxLifeTime = 2.2;
  steam.blendMode = ParticleSystem.BLENDMODE_STANDARD;
  steam.gravity = new Vector3(0, 0.35, 0);
  steam.direction1 = new Vector3(-0.2, 0.5, -0.2);
  steam.direction2 = new Vector3(0.2, 1.1, 0.2);
  steam.updateSpeed = 1 / 60;
  steam.emitRate = 0;
  steam.manualEmitCount = 0;
  steam.layerMask = FINE_DETAIL_LAYER;
  steam.start();
  return steam;
}

export function puffSteam(steam: ParticleSystem, at: Vector3): void {
  if (steam.emitter instanceof Vector3) steam.emitter.copyFrom(at);
  steam.manualEmitCount = PUFF;
}
