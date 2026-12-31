import { SEA_LEVEL } from "../../../terrain/terrainConstants";
import { bandReaderGlsl, bandReaderWgsl } from "../bandShaders";
import { SNOW_NOISE_GLSL, SNOW_NOISE_WGSL } from "../deep/snowNoiseShaders";
import { SNOW_WHITE } from "../snowCover";
import { BARE_ICE_GLSL, BARE_ICE_WGSL, PLATE } from "./bareIceShaders";
import { ICE_HOLDS_A_PERSON, ICE_SKIN, SEA_DEPTHS } from "./iceHour";

const f = (value: number): string => value.toFixed(4);
/** Water this little above the sea has joined it, as `WinterGround` agrees. */
export const ABOVE_THE_SEA = 0.05;
const [BEACH, SHELF, SLOPE, DEEP] = SEA_DEPTHS.map(f);

/**
 * Metres of ice on the sea over water this deep, and the share of the water
 * left open: `atSeaDepth` and `openShare`, for the waves' shader and the ice's.
 */
export const SEA_ICE_GLSL = `
float seaIceAt(float depth) {
  float shallow = mix(seaIce.x, seaIce.y, clamp((depth - ${BEACH}) / (${SHELF} - ${BEACH}), 0.0, 1.0));
  float middle = mix(shallow, seaIce.z, clamp((depth - ${SHELF}) / (${SLOPE} - ${SHELF}), 0.0, 1.0));
  return mix(middle, seaIce.w, clamp((depth - ${SLOPE}) / (${DEEP} - ${SLOPE}), 0.0, 1.0));
}
float seaOpenAt(float depth) {
  return 1.0 - smoothstep(${f(ICE_SKIN)}, ${f(ICE_HOLDS_A_PERSON)}, seaIceAt(depth));
}
`;

export const SEA_ICE_WGSL = `
fn seaIceAt(depth: f32) -> f32 {
  let shallow = mix(uniforms.seaIce.x, uniforms.seaIce.y, clamp((depth - ${BEACH}) / (${SHELF} - ${BEACH}), 0.0, 1.0));
  let middle = mix(shallow, uniforms.seaIce.z, clamp((depth - ${SHELF}) / (${SLOPE} - ${SHELF}), 0.0, 1.0));
  return mix(middle, uniforms.seaIce.w, clamp((depth - ${SLOPE}) / (${DEEP} - ${SLOPE}), 0.0, 1.0));
}
fn seaOpenAt(depth: f32) -> f32 {
  return 1.0 - smoothstep(${f(ICE_SKIN)}, ${f(ICE_HOLDS_A_PERSON)}, seaIceAt(depth));
}
`;

/** The share of the water that ice of this thickness covers, seen from too far off to tell its plates. */
export const ICE_COVER = (thick: string): string =>
  `smoothstep(0.1, 0.98, clamp((${thick} - ${f(ICE_SKIN)}) / ${f(ICE_HOLDS_A_PERSON - ICE_SKIN)}, 0.0, 1.0))`;

/**
 * Water turning to ice and back, in GLSL and then WGSL, line for line alike.
 *
 * Ice begins as plates with open water between. They grow, more come, and by
 * the thickness that holds a person they have closed into one sheet. A thaw is
 * the same the other way: the sheet cracks into plates that shrink, and go one
 * by one. So water you can walk on never shows a gap, and a gap is a warning.
 *
 * The thickness is read from the same numbers the player's footing reads
 * (`WinterGround`): a river's by its height, the sea's by its depth. Ice is
 * opaque, so alpha goes to 1 with it, and that is how `WaterPlugin` knows how
 * much water still shows. `diffuseColor` is whitened too: the water's blue is
 * multiplied in after this, and would tint the ice back to water. Where a
 * plate is too small on the screen to draw, their mean cover is laid instead.
 * Snow on the ice has the small ridges of the snow beside it.
 */
export const ICE_GLSL: Record<string, string> = {
  CUSTOM_FRAGMENT_DEFINITIONS: `${bandReaderGlsl("riverIce", "iceDeep")}
${bandReaderGlsl("iceSnow", "snowDeep")}
${SNOW_NOISE_GLSL}
vec2 iceHash(vec2 cell) {
  vec3 q = fract(vec3(cell.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}
vec2 icePlate(vec2 at) {
  vec2 cell = floor(at);
  vec2 nearest = vec2(9.0);
  float own = 0.0;
  for (int row = -1; row <= 1; row++) {
    for (int column = -1; column <= 1; column++) {
      vec2 beside = cell + vec2(float(column), float(row));
      vec2 hashed = iceHash(beside);
      float away = distance(beside + 0.1 + 0.8 * hashed, at);
      if (away < nearest.x) {
        nearest = vec2(away, nearest.x);
        own = fract(hashed.x * 7.0 + hashed.y * 3.0);
      } else {
        nearest.y = min(nearest.y, away);
      }
    }
  }
  return vec2(nearest.y - nearest.x, own);
}
${BARE_ICE_GLSL}`,
  CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
vec2 iceTilt = vec2(0.0);
float iceBare = 0.0;
{
#ifdef WATERSEA
  float iceThick = seaIceAt(seaDepthAt(vPositionW.xz));
#else
  float iceThick = mix(seaIce.x, riverIceAt(vPositionW.y), step(${f(SEA_LEVEL + ABOVE_THE_SEA)}, vPositionW.y));
#endif
  float iceShare = clamp((iceThick - ${f(ICE_SKIN)}) / ${f(ICE_HOLDS_A_PERSON - ICE_SKIN)}, 0.0, 1.0);
  if (iceShare > 0.0) {
    vec2 iceBent = iceBend(vPositionW.xz);
    vec2 plate = icePlate((vPositionW.xz + iceBent) / ${f(PLATE)});
    float grown = clamp((iceShare - 0.6 * plate.y) / 0.4, 0.0, 1.0);
    float gap = mix(0.9, -0.08, grown);
    float iceAway = distance(vPositionW, vEyePosition.xyz);
    float icePixel = iceAway * iceAway * 0.0012 / max(abs(vEyePosition.y - vPositionW.y), 1.0);
    float iceBlurred = smoothstep(1.0, 5.0, icePixel);
    float iceSoft = clamp(icePixel * 0.15, 0.008, 0.08);
    float whole = smoothstep(gap - iceSoft, gap + iceSoft, plate.x) * step(0.001, grown);
    float frozen = mix(whole, ${ICE_COVER("iceThick")}, iceBlurred);
    float snowed = smoothstep(0.004, 0.05, iceSnowAt(vPositionW.y)) * smoothstep(0.04, 0.07, iceThick);
    float iceFine = sqrt(icePixel * iceAway * 0.0012);
    vec3 surface = bareIce(vPositionW.xz, iceBent, normalize(vEyePosition.xyz - vPositionW), iceThick, plate.x, iceFine);
    surface *= 0.86 + 0.28 * mix(plate.y, 0.5, iceBlurred);
    surface = mix(surface, vec3(${SNOW_WHITE}), snowed);
    baseColor.rgb = mix(baseColor.rgb, surface, frozen);
    diffuseColor = mix(diffuseColor, vec3(1.0), frozen);
    alpha = mix(alpha, 1.0, frozen);
    iceTilt = snowLumps(vPositionW.xz * 13.0) * 0.1 * (1.0 - smoothstep(5.0, 16.0, iceAway));
    iceTilt += snowLumps(vPositionW.xz * vec2(2.6, 0.8)) * 0.2 * (1.0 - smoothstep(14.0, 45.0, iceAway));
    iceTilt *= frozen * snowed;
    iceBare = frozen * (1.0 - snowed);
  }
}
`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
normalW = normalize(normalW - vec3(iceTilt.x, 0.0, iceTilt.y));
`,
  CUSTOM_FRAGMENT_BEFORE_FOG: `
float iceMirror = (0.03 + 0.62 * pow(1.0 - max(dot(normalW, viewDirectionW), 0.0), 4.0)) * iceBare * waterHorizon.w;
vec3 iceSky = mix(waterHorizon.rgb, waterZenith.rgb, 1.0 - exp(-abs(viewDirectionW.y) * 3.5));
color.rgb = mix(color.rgb, iceSky, iceMirror);
`,
};

export const ICE_WGSL: Record<string, string> = {
  CUSTOM_FRAGMENT_DEFINITIONS: `${bandReaderWgsl("riverIce", "iceDeep")}
${bandReaderWgsl("iceSnow", "snowDeep")}
${SNOW_NOISE_WGSL}
fn iceHash(cell: vec2f) -> vec2f {
  var q = fract(vec3f(cell.xyx) * vec3f(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}
fn icePlate(at: vec2f) -> vec2f {
  let cell = floor(at);
  var nearest = vec2f(9.0);
  var own = 0.0;
  for (var row: i32 = -1; row <= 1; row++) {
    for (var column: i32 = -1; column <= 1; column++) {
      let beside = cell + vec2f(f32(column), f32(row));
      let hashed = iceHash(beside);
      let away = distance(beside + 0.1 + 0.8 * hashed, at);
      if (away < nearest.x) {
        nearest = vec2f(away, nearest.x);
        own = fract(hashed.x * 7.0 + hashed.y * 3.0);
      } else {
        nearest.y = min(nearest.y, away);
      }
    }
  }
  return vec2f(nearest.y - nearest.x, own);
}
${BARE_ICE_WGSL}`,
  CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
var iceTilt = vec2f(0.0);
var iceBare = 0.0;
{
  let icePlace = fragmentInputs.vPositionW;
#ifdef WATERSEA
  let iceThick = seaIceAt(seaDepthAt(icePlace.xz));
#else
  let iceThick = mix(uniforms.seaIce.x, riverIceAt(icePlace.y), step(${f(SEA_LEVEL + ABOVE_THE_SEA)}, icePlace.y));
#endif
  let iceShare = clamp((iceThick - ${f(ICE_SKIN)}) / ${f(ICE_HOLDS_A_PERSON - ICE_SKIN)}, 0.0, 1.0);
  if (iceShare > 0.0) {
    let iceBent = iceBend(icePlace.xz);
    let plate = icePlate((icePlace.xz + iceBent) / ${f(PLATE)});
    let grown = clamp((iceShare - 0.6 * plate.y) / 0.4, 0.0, 1.0);
    let gap = mix(0.9, -0.08, grown);
    let iceAway = distance(icePlace, scene.vEyePosition.xyz);
    let icePixel = iceAway * iceAway * 0.0012 / max(abs(scene.vEyePosition.y - icePlace.y), 1.0);
    let iceBlurred = smoothstep(1.0, 5.0, icePixel);
    let iceSoft = clamp(icePixel * 0.15, 0.008, 0.08);
    let whole = smoothstep(gap - iceSoft, gap + iceSoft, plate.x) * step(0.001, grown);
    let frozen = mix(whole, ${ICE_COVER("iceThick")}, iceBlurred);
    let snowed = smoothstep(0.004, 0.05, iceSnowAt(icePlace.y)) * smoothstep(0.04, 0.07, iceThick);
    let iceFine = sqrt(icePixel * iceAway * 0.0012);
    var surface = bareIce(icePlace.xz, iceBent, normalize(scene.vEyePosition.xyz - icePlace), iceThick, plate.x, iceFine);
    surface *= 0.86 + 0.28 * mix(plate.y, 0.5, iceBlurred);
    surface = mix(surface, vec3f(${SNOW_WHITE}), snowed);
    baseColor = vec4f(mix(baseColor.rgb, surface, frozen), baseColor.a);
    diffuseColor = mix(diffuseColor, vec3f(1.0), frozen);
    alpha = mix(alpha, 1.0, frozen);
    iceTilt = snowLumps(icePlace.xz * 13.0) * 0.1 * (1.0 - smoothstep(5.0, 16.0, iceAway));
    iceTilt += snowLumps(icePlace.xz * vec2f(2.6, 0.8)) * 0.2 * (1.0 - smoothstep(14.0, 45.0, iceAway));
    iceTilt *= frozen * snowed;
    iceBare = frozen * (1.0 - snowed);
  }
}
`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
normalW = normalize(normalW - vec3f(iceTilt.x, 0.0, iceTilt.y));
`,
  CUSTOM_FRAGMENT_BEFORE_FOG: `
let iceMirror = (0.03 + 0.62 * pow(1.0 - max(dot(normalW, viewDirectionW), 0.0), 4.0)) * iceBare * uniforms.waterHorizon.w;
let iceSky = mix(uniforms.waterHorizon.rgb, uniforms.waterZenith.rgb, 1.0 - exp(-abs(viewDirectionW.y) * 3.5));
color = vec4f(mix(color.rgb, iceSky, iceMirror), color.a);
`,
};
