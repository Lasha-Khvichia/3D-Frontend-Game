import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import type { ShadowQuality } from "../../settings/gameSettings";
import { createFarShadows } from "./farSunShadows";
import { createNearShadows } from "./nearSunShadows";

/** The sky light's shadows at a quality other than off. */
export function buildSkyShadows(light: DirectionalLight, quality: ShadowQuality): ShadowGenerator {
  return quality === "far" ? createFarShadows(light) : createNearShadows(light, quality === "low");
}
