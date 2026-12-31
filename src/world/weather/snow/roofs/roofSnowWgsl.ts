import { FALLEN_WGSL } from "../deep/fallenSnowShaders";
import { SNOW_NOISE_WGSL } from "../deep/snowNoiseShaders";
import { SNOW_WHITE } from "../snowCover";
import {
  CLEAR_FROM,
  LIP_SHARE,
  RIDGE_ROUND,
  RIDGE_SHARE,
  STANDS_OUT,
  TUCKED,
  TUCKED_UNDER,
  WIDEST_LIP,
} from "./roofSnowGlsl";

const f = (value: number): string => value.toFixed(3);

/** `roofSnowGlsl.ts` in WGSL, for WebGPU. Kept line for line alike. */
export const ROOF_SNOW_WGSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
attribute roofLip: vec4f;
attribute roofRidge: vec4f;
varying vRoofWall: f32;
${FALLEN_WGSL}
`,
    CUSTOM_VERTEX_UPDATE_WORLDPOS: `
let roofLip = vertexInputs.roofLip;
let roofRidge = vertexInputs.roofRidge;
let roofFell = snowDeepAt(0.0) * roofLip.z;
let roofLip0 = min(${f(WIDEST_LIP)}, ${f(LIP_SHARE)} * roofFell);
let roofOnLip = step(vec2f(0.5), abs(roofLip.xy));
let roofTurn = (abs(roofLip.xy) - 1.0) * 1.570796 * roofOnLip;
let roofOut = cos(roofTurn) * roofOnLip * sign(roofLip.xy);
let roofUp = mix(vec2f(1.0), sin(roofTurn), roofOnLip);
let roofIn = sign(roofLip.xy) * roofOnLip * (roofLip0 * (1.0 - cos(roofTurn)) - ${f(STANDS_OUT)});
worldPos.x -= roofIn.x;
worldPos.z -= roofIn.y;
let roofAcross = select(worldPos.x, worldPos.z, roofRidge.y > 0.5) - roofRidge.x;
let roofSoft = min(${f(RIDGE_ROUND)}, ${f(RIDGE_SHARE)} * roofFell) + 0.001;
let roofDrop = select(abs(roofAcross), 0.5 * (roofAcross * roofAcross / roofSoft + roofSoft), abs(roofAcross) < roofSoft);
let roofRise = roofFell - ${f(TUCKED)} * (1.0 - smoothstep(${f(TUCKED_UNDER)}, ${f(CLEAR_FROM)}, roofFell));
let roofFoot = roofRidge.w - abs(roofAcross) * roofRidge.z - ${f(TUCKED)};
let roofTop = roofRidge.w - roofDrop * roofRidge.z + roofRise - roofLip0 * (1.0 - roofUp.x * roofUp.y);
worldPos.y = mix(roofFoot, max(roofTop, roofFoot), roofLip.w);
let roofLean = roofRidge.z * clamp(roofAcross / roofSoft, -1.0, 1.0);
let roofUpward = normalize(select(vec3f(roofLean, 1.0, 0.0), vec3f(0.0, 1.0, roofLean), roofRidge.y > 0.5));
vertexOutputs.vNormalW = normalize(vec3f(roofOut.x, 0.0, roofOut.y) + roofUpward * (roofUp.x * roofUp.y + 0.001));
vertexOutputs.vRoofWall = 1.0 - roofUp.x * roofUp.y;
`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `
varying vRoofWall: f32;
${SNOW_NOISE_WGSL}
`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
let roofPlace = fragmentInputs.vPositionW;
let roofSide = smoothstep(0.5, 1.0, fragmentInputs.vRoofWall);
let roofLayer = snowNoise(vec2f(roofPlace.y * 17.0, dot(roofPlace.xz, vec2f(0.7, 0.4))));
baseColor = vec4f(vec3f(${SNOW_WHITE}) * (1.0 - 0.15 * roofSide * roofLayer) * mix(vec3f(1.0), vec3f(0.84, 0.91, 0.98), roofSide), baseColor.a);
diffuseColor = vec3f(1.0);
`,
    CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
let roofFar = distance(roofPlace, scene.vEyePosition.xyz);
var roofTilt = snowLumps(vec2f(roofPlace.x * 2.6, roofPlace.z * 0.8)) * 0.16 * (1.0 - smoothstep(30.0, 60.0, roofFar));
roofTilt += snowLumps(roofPlace.xz * 13.0) * 0.10 * (1.0 - smoothstep(6.0, 18.0, roofFar));
normalW = normalize(normalW - vec3f(roofTilt.x, 0.0, roofTilt.y));
`,
  },
};
