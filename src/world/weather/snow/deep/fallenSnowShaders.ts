import { bandReaderGlsl, bandReaderWgsl } from "../bandShaders";
import { SNOWY_RANGES } from "../snowCover";
import { LEVEL_UNIT, MAP_METRES } from "./snowSizes";

/** A byte of the map reads as 0 to 1: this many metres for the low one, 256 times it for the high one. */
const LOW_BYTE = (255 * LEVEL_UNIT).toFixed(8);

/**
 * How deep the snow has fallen on ground at a place, in both languages: the
 * winter's depth at that height, or the cap that never melts on the snowy
 * ranges. `snowDepthAt` is the same sum for the feet: change both.
 */
export const FALLEN_GLSL = `
${bandReaderGlsl("snowDeep", "snowDeep")}
float snowRange(vec2 xz) {
  float inside = 0.0;
  for (int i = 0; i < ${SNOWY_RANGES.length}; i++) {
    inside = max(inside, step(length(xz - snowRanges[i].xy), snowRanges[i].z));
  }
  return inside;
}
float snowCapAt(vec3 ground) {
  return snowRange(ground.xz) * snowLook.z * clamp((ground.y - snowLook.x) / snowLook.y, 0.0, 1.0);
}
float snowFallenAt(vec3 ground) {
  return max(snowDeepAt(ground.y), snowCapAt(ground));
}`;

export const FALLEN_WGSL = `
${bandReaderWgsl("snowDeep", "snowDeep")}
fn snowRange(xz: vec2f) -> f32 {
  var inside = 0.0;
  for (var i = 0; i < ${SNOWY_RANGES.length}; i++) {
    inside = max(inside, step(length(xz - uniforms.snowRanges[i].xy), uniforms.snowRanges[i].z));
  }
  return inside;
}
fn snowCapAt(ground: vec3f) -> f32 {
  return snowRange(ground.xz) * uniforms.snowLook.z * clamp((ground.y - uniforms.snowLook.x) / uniforms.snowLook.y, 0.0, 1.0);
}
fn snowFallenAt(ground: vec3f) -> f32 {
  return max(snowDeepAt(ground.y), snowCapAt(ground));
}`;

/**
 * Metres of snow gone from a place and metres piled on it (`PressedSnow`).
 * Each is two bytes, and blending between texels blends the number they make,
 * so the edge of a print is a slope and not a staircase.
 */
export const PRESS_GLSL = `
uniform highp sampler2D snowPress;
vec2 snowPressAt(vec2 xz) {
  vec4 bytes = texture2D(snowPress, xz / ${MAP_METRES.toFixed(1)});
  vec2 levels = (bytes.xz + bytes.yw * 256.0) * ${LOW_BYTE};
  return max(levels - snowClock.xy, vec2(0.0));
}`;

export const PRESS_WGSL = `
var snowPressSampler: sampler;
var snowPress: texture_2d<f32>;
fn snowPressAt(xz: vec2f) -> vec2f {
  let bytes = textureSampleLevel(snowPress, snowPressSampler, xz / ${MAP_METRES.toFixed(1)}, 0.0);
  let levels = (bytes.xz + bytes.yw * 256.0) * ${LOW_BYTE};
  return max(levels - uniforms.snowClock.xy, vec2f(0.0));
}`;
