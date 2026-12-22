import { frostSurface } from "../../seasons/FrostPlugin";
import { iceSurface } from "../../weather/snow/RiverIcePlugin";
import { snowSurface } from "../../weather/snow/SnowGroundPlugin";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
import { createRockMaterial } from "../../rocks/rockMaterial";
import { waterSurface } from "../../water/WaterPlugin";

/** Every material the rivers use, made once and shared by all three rivers. */
export function createRiverMaterials(scene: Scene) {
  const water = new StandardMaterial("river-water", scene);
  water.diffuseColor = new Color3(0.14, 0.34, 0.42);
  water.specularColor = new Color3(0.4, 0.4, 0.4);
  water.specularPower = 96;
  water.alpha = 0.78;
  // A ribbon has no inside; drawing both faces means its winding cannot hide it.
  water.backFaceCulling = false;
  // Its depth is kept, and it is drawn before the sea (`Rivers`): the sea's own
  // sheet runs on under the river where its bed is cut that low, and showed through.
  water.needDepthPrePass = true;
  // It freezes in deep winter; the sea, with its own material, never does.
  iceSurface(water);
  waterSurface(water, false);

  const timber = new StandardMaterial("bridge-timber", scene);
  frostSurface(timber);
  snowSurface(timber);
  timber.diffuseColor = new Color3(0.42, 0.3, 0.19);
  timber.specularColor = Color3.Black();

  // Unlit, so no sun or firelight can pick out the inside of the black block.
  const darkness = new StandardMaterial("spring-darkness", scene);
  darkness.disableLighting = true;
  darkness.diffuseColor = Color3.Black();
  darkness.specularColor = Color3.Black();

  return { water, timber, darkness, rock: createRockMaterial(scene) };
}
