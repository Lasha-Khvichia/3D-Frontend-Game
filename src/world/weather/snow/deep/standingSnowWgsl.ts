import { SNOW_WHITE } from "../snowCover";
import { FALLEN_WGSL, PRESS_WGSL } from "./fallenSnowShaders";
import {
  BED_LOWEST,
  BED_SAMPLES,
  BED_SPACING,
  BED_UNIT,
  EDGE_AT,
  EDGE_FROM,
  HOLD_UNIT,
} from "./snowSizes";
import { sunlitOnly } from "./standingSnowGlsl";

const f = (value: number): string => value.toFixed(6);

/** `standingSnowGlsl.ts` in WGSL, for WebGPU. Kept line for line alike. */
export const STANDING_SNOW_WGSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
var snowBedSampler: sampler;
var snowBed: texture_2d<f32>;
var snowSlopesSampler: sampler;
var snowSlopes: texture_2d<f32>;
${PRESS_WGSL}
${FALLEN_WGSL}
varying vSnowLies: vec3f;
fn snowBedSample(cell: vec2f) -> vec2f {
  let wrapped = cell - floor(cell / ${f(BED_SAMPLES)}) * ${f(BED_SAMPLES)};
  let b = floor(textureSampleLevel(snowBed, snowBedSampler, (wrapped + 0.5) / ${f(BED_SAMPLES)}, 0.0) * 255.0 + 0.5);
  let high = floor(b.z / 16.0);
  return vec2f((b.x * 4096.0 + b.y * 16.0 + high) * ${f(BED_UNIT)} + ${f(BED_LOWEST)}, ((b.z - high * 16.0) * 256.0 + b.w) * ${f(HOLD_UNIT)});
}
`,
    CUSTOM_VERTEX_UPDATE_WORLDPOS: `
let snowCell = floor(worldPos.xz / ${f(BED_SPACING)});
let snowPart = worldPos.xz / ${f(BED_SPACING)} - snowCell;
let snowNear = mix(snowBedSample(snowCell), snowBedSample(snowCell + vec2f(1.0, 0.0)), snowPart.x);
let snowBeyond = mix(snowBedSample(snowCell + vec2f(0.0, 1.0)), snowBedSample(snowCell + vec2f(1.0, 1.0)), snowPart.x);
let snowUnder = mix(snowNear, snowBeyond, snowPart.y);
let snowFell = snowFallenAt(vec3f(worldPos.x, snowUnder.x, worldPos.z));
let snowRises = textureSampleLevel(snowSlopes, snowSlopesSampler, (worldPos.xz / ${f(BED_SPACING)} + 0.5) / ${f(BED_SAMPLES)}, 0.0);
let snowLies = vec3f(snowFell * snowUnder.y, snowRises.xy + snowRises.zw * snowFell);
vertexOutputs.vSnowLies = snowLies;
let snowTaken = snowPressAt(worldPos.xz);
let snowEdge = smoothstep(${f(EDGE_FROM)}, ${f(EDGE_AT)}, distance(worldPos.xz, uniforms.snowMiddle.xy));
worldPos.y = snowUnder.x + max(snowLies.x - snowTaken.x, 0.0) + snowTaken.y - 0.3 * snowEdge;
vertexOutputs.vNormalW = normalize(vec3f(-snowLies.y, 1.0, -snowLies.z));
`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `
${PRESS_WGSL}
varying vSnowLies: vec3f;
fn snowHash(p: vec2f) -> f32 {
  var q = fract(vec3f(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
fn snowNoise(p: vec2f) -> f32 {
  let cell = floor(p);
  var t = fract(p);
  t = t * t * (3.0 - 2.0 * t);
  let low = mix(snowHash(cell), snowHash(cell + vec2f(1.0, 0.0)), t.x);
  let high = mix(snowHash(cell + vec2f(0.0, 1.0)), snowHash(cell + vec2f(1.0, 1.0)), t.x);
  return mix(low, high, t.y);
}
fn snowLumps(p: vec2f) -> vec2f {
  let here = snowNoise(p);
  return vec2f(snowNoise(p + vec2f(0.35, 0.0)) - here, snowNoise(p + vec2f(0.0, 0.35)) - here);
}
fn snowGrain(p: vec2f, close: f32) -> vec2f {
  return snowLumps(p * 9.0) * 0.9 + snowLumps(p * vec2f(26.0, 34.0)) * 0.5 * close;
}
fn snowStandsAt(lies: f32, xz: vec2f) -> f32 {
  let taken = snowPressAt(xz);
  return max(lies - taken.x, 0.0) + taken.y;
}
`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
let snowPlace = fragmentInputs.vPositionW;
let snowLies = fragmentInputs.vSnowLies;
let snowXz = snowPlace.xz;
let snowTaken = snowPressAt(snowXz);
let snowStands = max(snowLies.x - snowTaken.x, 0.0) + snowTaken.y;
let snowTrod = smoothstep(0.004, 0.03, snowTaken.x);
let snowPatchy = mix(0.4 + 1.2 * snowNoise(vec2f(snowXz.x * 0.18, snowXz.y * 0.05)), 1.0, smoothstep(0.06, 0.2, snowLies.x));
let snowCover = smoothstep(0.004, 0.05, snowStands * snowPatchy) + 0.7 * snowTrod * smoothstep(0.004, 0.016, snowStands);
if (smoothstep(0.5, 0.95, snowCover) <= snowHash(floor(snowXz * 70.0))) { discard; }
let snowFar = distance(snowPlace, scene.vEyePosition.xyz);
let snowStep = 0.018 + 0.0016 * snowFar;
let snowRise = vec2f(
  snowStandsAt(snowLies.x, snowXz + vec2f(snowStep, 0.0)) - snowStandsAt(snowLies.x, snowXz - vec2f(snowStep, 0.0)),
  snowStandsAt(snowLies.x, snowXz + vec2f(0.0, snowStep)) - snowStandsAt(snowLies.x, snowXz - vec2f(0.0, snowStep))) / (2.0 * snowStep);
let snowRound = vec4f(
  snowStandsAt(snowLies.x, snowXz + vec2f(0.21, 0.13)), snowStandsAt(snowLies.x, snowXz + vec2f(-0.13, 0.21)),
  snowStandsAt(snowLies.x, snowXz + vec2f(-0.21, -0.13)), snowStandsAt(snowLies.x, snowXz + vec2f(0.13, -0.21)));
var snowSunlit = 1.0;
var snowOpen = 1.0;
if (dot(abs(snowRound - snowLies.x), vec4f(1.0)) + snowTaken.x + snowTaken.y > 0.002) {
  snowOpen = 1.0 / (1.0 + 1.5 * dot(max(snowRound - snowStands, vec4f(0.0)), vec4f(1.0)));
  let snowLevel = max(length(uniforms.snowSun.xz), 0.05);
  let snowWay = uniforms.snowSun.xz / snowLevel;
  let snowClimb = max(uniforms.snowSun.y, 0.02) / snowLevel - dot(snowLies.yz, snowWay);
  var snowBlocked = 0.0;
  var snowGone = 0.03;
  for (var i = 0; i < 8; i++) {
    let over = snowStandsAt(snowLies.x, snowXz + snowWay * snowGone) - snowStands - snowClimb * snowGone;
    snowBlocked = max(snowBlocked, over / (0.012 + 0.12 * snowGone));
    snowGone *= 1.75;
  }
  snowSunlit = 1.0 - clamp(snowBlocked, 0.0, 1.0) * (1.0 - smoothstep(14.0, 20.0, snowFar));
}
var snowTilt = snowLies.yz + snowRise;
let snowClose = 1.0 - smoothstep(2.0, 9.0, snowFar);
snowTilt += snowLumps(snowXz * 38.0) * 0.22 * snowClose;
// A wall of snow glows with the light that comes through it: it is never as dark as its slope.
snowTilt /= 1.0 + 0.4 * length(snowTilt);
snowTilt += snowLumps(snowXz * 13.0) * (0.10 + 0.5 * snowTrod) * (1.0 - smoothstep(5.0, 16.0, snowFar));
snowTilt += snowLumps(vec2f(snowXz.x * 2.6, snowXz.y * 0.8)) * 0.16 * (1.0 - snowTrod) * (1.0 - smoothstep(14.0, 24.0, snowFar));
let snowWall = smoothstep(0.9, 2.5, length(snowRise));
let snowFace = abs(snowRise) / max(length(snowRise), 0.001) * snowWall;
let snowAlongX = snowGrain(vec2f(snowXz.x, snowPlace.y), snowClose) * snowFace.y;
let snowAlongZ = snowGrain(vec2f(snowXz.y, snowPlace.y), snowClose) * snowFace.x;
snowTilt += vec2f(snowAlongX.x, snowAlongZ.x);
let snowLayer = snowNoise(vec2f(snowPlace.y * 17.0, dot(snowXz, vec2f(0.7, 0.4))));
let snowBright = (1.0 - 0.15 * snowWall * snowLayer) * (1.0 - 0.05 * snowTrod);
baseColor = vec4f(vec3f(${SNOW_WHITE}) * snowBright * mix(vec3f(0.62, 0.76, 0.94), vec3f(1.0), snowOpen), baseColor.a);
diffuseColor = vec3f(1.0);
`,
    CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
normalW = normalize(vec3f(-snowTilt.x, 1.0 + snowAlongX.y + snowAlongZ.y, -snowTilt.y));
`,
    CUSTOM_FRAGMENT_BEFORE_FOG: `
let snowShaded = 1.0 - snowSunlit * clamp(1.5 * dot(normalW, uniforms.snowSun.xyz), 0.0, 1.0);
color = vec4f(color.rgb + vec3f(0.25, 0.33, 0.45) * snowBright * uniforms.snowSun.w * snowShaded * max(snowWall, 1.0 - snowOpen) * (0.55 + 0.45 * snowOpen), color.a);
if (snowClose > 0.0 && uniforms.snowSun.w > 0.01) {
  let snowGrid = (snowXz + snowPlace.y * vec2f(0.83, 0.57)) * 170.0;
  let snowCrystal = floor(snowGrid);
  let snowTurn = fract(snowHash(snowCrystal) * 13.0 + dot(viewDirectionW, vec3f(2.3, 1.7, 2.9)) * (1.0 + snowHash(snowCrystal + 5.5)));
  color = vec4f(color.rgb + smoothstep(0.985, 1.0, snowTurn) * step(0.8, snowHash(snowCrystal + 9.1)) * snowClose * snowSunlit * uniforms.snowSun.w * smoothstep(0.5, 0.2, distance(fract(snowGrid), vec2f(0.5))), color.a);
}
`,
    ...sunlitOnly(
      (index) =>
        `diffuse${index} = vec4f(diffuse${index}.rgb * mix(vec3f(0.2, 0.3, 0.46), vec3f(1.0), snowSunlit), diffuse${index}.a);`,
    ),
  },
};
