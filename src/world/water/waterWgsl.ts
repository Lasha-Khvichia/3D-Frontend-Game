import { SEA_ICE_WGSL } from "../weather/snow/ice/iceShaders";
import { SEA_WAVES } from "./waveSpectrum";
import { LOOK } from "./waterLook";

const SEA_SHARED = `${SEA_ICE_WGSL}
var waterBedSampler: sampler;
var waterBed: texture_2d<f32>;
fn seaDepthAt(at: vec2f) -> f32 {
  return -textureSampleLevel(waterBed, waterBedSampler, (at - uniforms.seaBed.xy) / uniforms.seaBed.z, 0.0).r;
}
fn seaShareAt(depth: f32) -> f32 {
  let most = ${LOOK.breaksAt} * max(depth, 0.0);
  return seaOpenAt(depth) * most / sqrt(most * most + uniforms.seaForm.x * uniforms.seaForm.x + 0.000001);
}
`;

/** `waterGlsl.ts` in WGSL, for WebGPU. Kept line for line alike. */
export const WATER_WGSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
#ifdef WATERSEA
varying vSeaRest: vec2f;
${SEA_SHARED}
#endif
`,
    CUSTOM_VERTEX_UPDATE_WORLDPOS: `
#ifdef WATERSEA
let seaRest = worldPos.xz;
vertexOutputs.vSeaRest = seaRest;
let seaDepth = seaDepthAt(seaRest);
let seaShare = seaShareAt(seaDepth);
let seaGap = length(positionUpdated.xz) * ${LOOK.ringGap};
for (var i = 0; i < ${SEA_WAVES}; i++) {
  let wave = uniforms.seaWaves[i];
  let lean = uniforms.seaLeans[i];
  let cycle = dot(wave.xy, seaRest - uniforms.seaAnchor.xy) + wave.z;
  let drawn = seaShare * (1.0 - smoothstep(lean.w * 0.16, lean.w * 0.33, seaGap));
  let sideways = lean.xy * sin(cycle) * drawn;
  worldPos = worldPos + vec4f(-sideways.x, wave.w * cos(cycle) * drawn, -sideways.y, 0.0);
}
worldPos.y += uniforms.seaForm.y * sin(uniforms.seaBed.w + seaRest.x * ${LOOK.washX} - seaRest.y * ${LOOK.washZ}) * exp(-max(seaDepth, 0.0) / ${LOOK.washDepth}) * seaOpenAt(seaDepth);
#endif
`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `
var waterFineSampler: sampler;
var waterFine: texture_2d<f32>;
var waterPoolSampler: sampler;
var waterPool: texture_2d<f32>;
#ifdef WATERSEA
varying vSeaRest: vec2f;
${SEA_SHARED}
#endif
`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
let waterOpen = clamp((1.0 - alpha) / (1.0 - uniforms.vDiffuseColor.a), 0.0, 1.0);
let waterPlace = fragmentInputs.vPositionW;
let waterFar = distance(waterPlace, scene.vEyePosition.xyz);
let waterNear = textureSample(waterFine, waterFineSampler, waterPlace.xz * 0.17 - uniforms.waterDrift.xy);
let waterWide = textureSample(waterFine, waterFineSampler, waterPlace.zx * 0.071 - uniforms.waterDrift.zw);
let waterFroth = textureSample(waterFine, waterFineSampler, waterPlace.zx * 0.53 + uniforms.waterDrift.xy).w;
var waterTilt = (waterNear.xy + waterWide.yx - 1.0) * uniforms.seaForm.w;
var waterFolded = 0.0;
let poolAt = (waterPlace.xz - uniforms.waterPoolArea.xy) / uniforms.waterPoolArea.z;
let poolInside = (vec2f(1.0) - smoothstep(vec2f(0.36), vec2f(0.5), abs(poolAt - 0.5))) * uniforms.waterPoolArea.w;
let pool = textureSampleLevel(waterPool, waterPoolSampler, poolAt, 0.0) * poolInside.x * poolInside.y;
let poolSlope = (pool.xy * 255.0 - 128.0 * poolInside.x * poolInside.y) / 127.0 * ${LOOK.poolSteepest};
waterTilt -= poolSlope;
var waterFoam = pool.z;
#ifdef WATERSEA
let seaStill = seaDepthAt(waterPlace.xz);
let seaShare = seaShareAt(seaDepthAt(fragmentInputs.vSeaRest));
for (var i = 0; i < ${SEA_WAVES}; i++) {
  let wave = uniforms.seaWaves[i];
  let lean = uniforms.seaLeans[i];
  let cycle = dot(wave.xy, fragmentInputs.vSeaRest - uniforms.seaAnchor.xy) + wave.z;
  let drawn = seaShare * (1.0 - smoothstep(lean.w * 12.0, lean.w * 40.0, waterFar));
  waterTilt += wave.xy * (wave.w * sin(cycle) * drawn);
  waterFolded += lean.z * cos(cycle) * drawn;
}
let seaRise = (waterPlace.y - ${LOOK.seaLevel}) / max(uniforms.seaForm.x * seaShare, 0.05);
let seaOver = waterPlace.y - ${LOOK.seaLevel} + seaStill;
let seaCaps = (smoothstep(0.06, 0.42, waterFolded) * 0.72 + 0.16 * smoothstep(-0.3, 0.7, seaRise)) * uniforms.seaForm.z;
let seaSurf = (1.0 - smoothstep(0.3, 1.3, ${LOOK.breaksAt} * seaStill / max(uniforms.seaForm.x, 0.01))) * smoothstep(0.3, 1.4, uniforms.seaForm.x) * smoothstep(-0.5, 0.7, seaRise);
let seaTurn = min(seaStill, ${LOOK.shelf}) * ${LOOK.boresNear} + max(seaStill - ${LOOK.shelf}, 0.0) * ${LOOK.boresFar};
let seaBore = fract((seaTurn + waterWide.w * 3.0) / 6.283185 + uniforms.seaBed.w / 3.141593);
let seaRoll = smoothstep(0.0, 0.08, seaBore) * (1.0 - seaBore) * (1.0 - seaBore);
let seaEdge = (1.0 - smoothstep(0.0, 0.07, seaOver)) * 0.62;
waterFoam = max(waterFoam, max(seaCaps, max(seaSurf * (0.3 + 0.62 * seaRoll), seaEdge)));
diffuseColor = mix(diffuseColor, mix(mix(vec3f(${LOOK.trough}), vec3f(${LOOK.crest}), smoothstep(-0.8, 1.0, seaRise)), vec3f(${LOOK.storm}), uniforms.seaForm.z * 0.7), waterOpen);
alpha = mix(1.0, mix(0.12, 0.88, 1.0 - exp(-max(seaOver, 0.0) * 1.7)), waterOpen);
#endif
let waterRing = clamp(dot(poolSlope, uniforms.waterSun.xy) * -2.4, -0.4, 0.6) * waterOpen;
alpha = min(1.0, alpha + abs(waterRing) * 0.5);
let waterLace = waterFroth * 0.45 + waterNear.w * 0.35 + waterWide.w * 0.2;
let waterWhite = smoothstep(0.88 - waterFoam, 1.2 - waterFoam, waterLace) * smoothstep(0.0, 0.08, waterFoam) * waterOpen;
let waterBody = 0.55 + 0.75 * waterLace;
diffuseColor = mix(diffuseColor, vec3f(${LOOK.foam}) * waterBody, waterWhite);
alpha = mix(alpha, 1.0, waterWhite * 0.9);
`,
    CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
normalW = normalize(mix(normalW, normalize(vec3f(waterTilt.x, 1.0 - min(waterFolded, 0.8), waterTilt.y)), waterOpen));
`,
    CUSTOM_FRAGMENT_BEFORE_FOG: `
let waterDay = dot(uniforms.waterHorizon.rgb, vec3f(0.3, 0.6, 0.1)) * 1.6;
color = vec4f(color.rgb * (1.0 + min(waterRing, 0.0)) + waterDay * 0.45 * max(waterRing, 0.0), color.a);
color = vec4f(mix(color.rgb, max(color.rgb, vec3f(waterDay * waterBody)), waterWhite * 0.7), color.a);
let waterFacing = max(dot(normalW, viewDirectionW), 0.0) + uniforms.seaForm.w * 0.12;
let waterMirror = (0.02 + 0.98 * pow(1.0 - min(waterFacing, 1.0), 5.0)) * uniforms.waterHorizon.w * waterOpen * (1.0 - waterWhite);
let waterUp = abs(reflect(-viewDirectionW, normalW).y);
let waterSky = mix(uniforms.waterHorizon.rgb, uniforms.waterZenith.rgb, 1.0 - exp(-waterUp * 3.5));
color = vec4f(mix(color.rgb, waterSky, waterMirror), mix(color.a, 1.0, waterMirror));
`,
  },
};
