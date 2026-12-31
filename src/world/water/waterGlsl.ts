import { SEA_ICE_GLSL } from "../weather/snow/ice/iceShaders";
import { SEA_WAVES } from "./waveSpectrum";
import { LOOK } from "./waterLook";

/** What the sea's vertices and pixels both need: the bed under them, the rules at the shore, and the ice that stills it. */
const SEA_SHARED = `${SEA_ICE_GLSL}
uniform sampler2D waterBed;
float seaDepthAt(vec2 at) {
  return -texture2D(waterBed, (at - seaBed.xy) / seaBed.z).r;
}
float seaShareAt(float depth) {
  float most = ${LOOK.breaksAt} * max(depth, 0.0);
  return seaOpenAt(depth) * most / sqrt(most * most + seaForm.x * seaForm.x + 0.000001);
}
`;

/**
 * Moving water on a standard material, for WebGL. `waterWgsl.ts` is this in
 * WGSL, line for line. The waves are the sum `SeaWaves` works out for the
 * swimmer: change one and change all three.
 */
export const WATER_GLSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
#ifdef WATERSEA
varying vec2 vSeaRest;
${SEA_SHARED}
#endif
`,
    CUSTOM_VERTEX_UPDATE_WORLDPOS: `
#ifdef WATERSEA
vSeaRest = worldPos.xz;
float seaDepth = seaDepthAt(vSeaRest);
float seaShare = seaShareAt(seaDepth);
float seaGap = length(positionUpdated.xz) * ${LOOK.ringGap};
for (int i = 0; i < ${SEA_WAVES}; i++) {
  vec4 wave = seaWaves[i];
  vec4 lean = seaLeans[i];
  float cycle = dot(wave.xy, vSeaRest - seaAnchor.xy) + wave.z;
  float drawn = seaShare * (1.0 - smoothstep(lean.w * 0.16, lean.w * 0.33, seaGap));
  worldPos.y += wave.w * cos(cycle) * drawn;
  worldPos.xz -= lean.xy * sin(cycle) * drawn;
}
worldPos.y += seaForm.y * sin(seaBed.w + vSeaRest.x * ${LOOK.washX} - vSeaRest.y * ${LOOK.washZ}) * exp(-max(seaDepth, 0.0) / ${LOOK.washDepth}) * seaOpenAt(seaDepth);
#endif
`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `
uniform sampler2D waterFine;
uniform sampler2D waterPool;
#ifdef WATERSEA
varying vec2 vSeaRest;
${SEA_SHARED}
#endif
`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
float waterOpen = clamp((1.0 - alpha) / (1.0 - vDiffuseColor.a), 0.0, 1.0);
float waterFar = distance(vPositionW, vEyePosition.xyz);
vec4 waterNear = texture2D(waterFine, vPositionW.xz * 0.17 - waterDrift.xy);
vec4 waterWide = texture2D(waterFine, vPositionW.zx * 0.071 - waterDrift.zw);
float waterFroth = texture2D(waterFine, vPositionW.zx * 0.53 + waterDrift.xy).w;
vec2 waterTilt = (waterNear.xy + waterWide.yx - 1.0) * seaForm.w;
float waterFolded = 0.0;
vec2 poolAt = (vPositionW.xz - waterPoolArea.xy) / waterPoolArea.z;
vec2 poolInside = (1.0 - smoothstep(vec2(0.36), vec2(0.5), abs(poolAt - 0.5))) * waterPoolArea.w;
vec4 pool = texture2D(waterPool, poolAt) * poolInside.x * poolInside.y;
vec2 poolSlope = (pool.xy * 255.0 - 128.0 * poolInside.x * poolInside.y) / 127.0 * ${LOOK.poolSteepest};
waterTilt -= poolSlope;
float waterFoam = pool.z;
#ifdef WATERSEA
float seaStill = seaDepthAt(vPositionW.xz);
float seaShare = seaShareAt(seaDepthAt(vSeaRest));
for (int i = 0; i < ${SEA_WAVES}; i++) {
  vec4 wave = seaWaves[i];
  vec4 lean = seaLeans[i];
  float cycle = dot(wave.xy, vSeaRest - seaAnchor.xy) + wave.z;
  float drawn = seaShare * (1.0 - smoothstep(lean.w * 12.0, lean.w * 40.0, waterFar));
  waterTilt += wave.xy * (wave.w * sin(cycle) * drawn);
  waterFolded += lean.z * cos(cycle) * drawn;
}
float seaRise = (vPositionW.y - ${LOOK.seaLevel}) / max(seaForm.x * seaShare, 0.05);
float seaOver = vPositionW.y - ${LOOK.seaLevel} + seaStill;
float seaCaps = (smoothstep(0.06, 0.42, waterFolded) * 0.72 + 0.16 * smoothstep(-0.3, 0.7, seaRise)) * seaForm.z;
float seaSurf = (1.0 - smoothstep(0.3, 1.3, ${LOOK.breaksAt} * seaStill / max(seaForm.x, 0.01))) * smoothstep(0.3, 1.4, seaForm.x) * smoothstep(-0.5, 0.7, seaRise);
float seaTurn = min(seaStill, ${LOOK.shelf}) * ${LOOK.boresNear} + max(seaStill - ${LOOK.shelf}, 0.0) * ${LOOK.boresFar};
float seaBore = fract((seaTurn + waterWide.w * 3.0) / 6.283185 + seaBed.w / 3.141593);
float seaRoll = smoothstep(0.0, 0.08, seaBore) * (1.0 - seaBore) * (1.0 - seaBore);
float seaEdge = (1.0 - smoothstep(0.0, 0.07, seaOver)) * 0.62;
waterFoam = max(waterFoam, max(seaCaps, max(seaSurf * (0.3 + 0.62 * seaRoll), seaEdge)));
diffuseColor = mix(diffuseColor, mix(mix(vec3(${LOOK.trough}), vec3(${LOOK.crest}), smoothstep(-0.8, 1.0, seaRise)), vec3(${LOOK.storm}), seaForm.z * 0.7), waterOpen);
alpha = mix(1.0, mix(0.12, 0.88, 1.0 - exp(-max(seaOver, 0.0) * 1.7)), waterOpen);
#endif
float waterRing = clamp(dot(poolSlope, waterSun.xy) * -2.4, -0.4, 0.6) * waterOpen;
alpha = min(1.0, alpha + abs(waterRing) * 0.5);
float waterLace = waterFroth * 0.45 + waterNear.w * 0.35 + waterWide.w * 0.2;
float waterWhite = smoothstep(0.88 - waterFoam, 1.2 - waterFoam, waterLace) * smoothstep(0.0, 0.08, waterFoam) * waterOpen;
float waterBody = 0.55 + 0.75 * waterLace;
diffuseColor = mix(diffuseColor, vec3(${LOOK.foam}) * waterBody, waterWhite);
alpha = mix(alpha, 1.0, waterWhite * 0.9);
`,
    CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
normalW = normalize(mix(normalW, normalize(vec3(waterTilt.x, 1.0 - min(waterFolded, 0.8), waterTilt.y)), waterOpen));
`,
    CUSTOM_FRAGMENT_BEFORE_FOG: `
float waterDay = dot(waterHorizon.rgb, vec3(0.3, 0.6, 0.1)) * 1.6;
color.rgb = color.rgb * (1.0 + min(waterRing, 0.0)) + waterDay * 0.45 * max(waterRing, 0.0);
color.rgb = mix(color.rgb, max(color.rgb, vec3(waterDay * waterBody)), waterWhite * 0.7);
float waterFacing = max(dot(normalW, viewDirectionW), 0.0) + seaForm.w * 0.12;
float waterMirror = (0.02 + 0.98 * pow(1.0 - min(waterFacing, 1.0), 5.0)) * waterHorizon.w * waterOpen * (1.0 - waterWhite);
float waterUp = abs(reflect(-viewDirectionW, normalW).y);
vec3 waterSky = mix(waterHorizon.rgb, waterZenith.rgb, 1.0 - exp(-waterUp * 3.5));
color.rgb = mix(color.rgb, waterSky, waterMirror);
color.a = mix(color.a, 1.0, waterMirror);
`,
  },
};
