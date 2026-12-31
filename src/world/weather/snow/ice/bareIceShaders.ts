/** Metres across a plate of ice. */
export const PLATE = 5;
/** Metres between the hair cracks inside a plate. */
const HAIR = "0.9";
/** Metres between the bubbles frozen into it. */
const BUBBLES = "0.09";

/**
 * Ice with no snow on it, in GLSL and then WGSL, line for line alike.
 *
 * Clear ice is dark, because the water under it is; it is milky where it froze
 * with air in it. A crack is a thin white line at the top and goes down as a
 * pale sheet, which leans away from the eye as light does in ice. Hair cracks
 * and bubbles are drawn close by only: further off each is under a pixel.
 *
 * `iceBend` is what keeps cracks from running straight: a shift for every
 * place, worked out once and used by every layer. Both need `icePlate` and
 * `snowNoise` in front of them.
 */
export const BARE_ICE_GLSL = `
vec2 iceBend(vec2 at) {
  vec2 wide = vec2(snowNoise(at * 0.6), snowNoise(at.yx * 0.6 + 31.0));
  return wide * 0.7 + 0.1 * vec2(snowNoise(at * 2.7 + 7.0), snowNoise(at.yx * 2.7 + 19.0));
}
float iceLine(float apart, float wide, float pixel) {
  return (1.0 - smoothstep(wide, wide + max(pixel, wide), apart)) * min(1.0, 2.5 * wide / max(pixel, 0.0001));
}
vec3 bareIce(vec2 at, vec2 bend, vec3 toEye, float thick, float edge, float pixel) {
  float close = 1.0 - smoothstep(0.02, 0.07, pixel);
  float cloud = snowNoise(at * 0.31 + 3.0) * 0.55 + snowNoise(at * 1.1 + 11.0) * 0.3 + snowNoise(at * 4.3) * 0.15;
  float milky = smoothstep(0.4, 0.78, cloud);
  vec3 ice = mix(vec3(0.17, 0.4, 0.5), vec3(0.32, 0.62, 0.72), smoothstep(0.03, 0.3, thick));
  ice = mix(ice, vec3(0.82, 0.96, 1.02), milky * 0.7);
  float frost = snowNoise(at * vec2(0.42, 1.25) + bend) * 0.7 + snowNoise(at * vec2(3.1, 7.7)) * 0.3;
  float white = 0.9 * iceLine(edge * ${PLATE / 2}, 0.008, pixel) + 0.5 * smoothstep(0.55, 0.8, frost);
  if (close > 0.0) {
    float across = length(toEye.xz) / 1.31;
    vec2 lean = toEye.xz / max(length(toEye.xz), 0.001) * across / sqrt(1.0 - across * across);
    vec2 under = at - lean * thick * 0.6;
    float sheet = 1.0 - smoothstep(0.0, 0.16, icePlate((under + bend) / ${PLATE}.0).x * ${PLATE / 2});
    float hair = iceLine(icePlate((at + bend * 0.6 + 40.0) / ${HAIR}).x * 0.65, 0.004, pixel);
    hair *= smoothstep(0.34, 0.52, snowNoise(at * 0.45 + 71.0));
    vec2 cell = floor(under / ${BUBBLES});
    vec2 hashed = iceHash(cell);
    float off = distance(fract(under / ${BUBBLES}), 0.3 + 0.4 * hashed) * ${BUBBLES};
    float size = 0.017 * hashed.x * smoothstep(0.6, 0.85, snowNoise(at * 0.8 + 53.0));
    float bubble = (1.0 - smoothstep(size * 0.6, size + pixel, off)) * step(0.003, size);
    white += close * (0.3 * sheet * sheet + 0.6 * hair + 0.4 * bubble);
    ice *= 1.0 + close * (0.1 + 0.3 * milky) * (snowNoise(at * 14.0) + snowNoise(at * 37.0) - 1.0);
  }
  return mix(ice, vec3(1.2, 1.3, 1.34), clamp(white, 0.0, 0.95));
}`;

export const BARE_ICE_WGSL = `
fn iceBend(at: vec2f) -> vec2f {
  let wide = vec2f(snowNoise(at * 0.6), snowNoise(at.yx * 0.6 + 31.0));
  return wide * 0.7 + 0.1 * vec2f(snowNoise(at * 2.7 + 7.0), snowNoise(at.yx * 2.7 + 19.0));
}
fn iceLine(apart: f32, wide: f32, pixel: f32) -> f32 {
  return (1.0 - smoothstep(wide, wide + max(pixel, wide), apart)) * min(1.0, 2.5 * wide / max(pixel, 0.0001));
}
fn bareIce(at: vec2f, bend: vec2f, toEye: vec3f, thick: f32, edge: f32, pixel: f32) -> vec3f {
  let close = 1.0 - smoothstep(0.02, 0.07, pixel);
  let cloud = snowNoise(at * 0.31 + 3.0) * 0.55 + snowNoise(at * 1.1 + 11.0) * 0.3 + snowNoise(at * 4.3) * 0.15;
  let milky = smoothstep(0.4, 0.78, cloud);
  var ice = mix(vec3f(0.17, 0.4, 0.5), vec3f(0.32, 0.62, 0.72), smoothstep(0.03, 0.3, thick));
  ice = mix(ice, vec3f(0.82, 0.96, 1.02), milky * 0.7);
  let frost = snowNoise(at * vec2f(0.42, 1.25) + bend) * 0.7 + snowNoise(at * vec2f(3.1, 7.7)) * 0.3;
  var white = 0.9 * iceLine(edge * ${PLATE / 2}, 0.008, pixel) + 0.5 * smoothstep(0.55, 0.8, frost);
  if (close > 0.0) {
    let across = length(toEye.xz) / 1.31;
    let lean = toEye.xz / max(length(toEye.xz), 0.001) * across / sqrt(1.0 - across * across);
    let under = at - lean * thick * 0.6;
    let sheet = 1.0 - smoothstep(0.0, 0.16, icePlate((under + bend) / ${PLATE}.0).x * ${PLATE / 2});
    var hair = iceLine(icePlate((at + bend * 0.6 + 40.0) / ${HAIR}).x * 0.65, 0.004, pixel);
    hair *= smoothstep(0.34, 0.52, snowNoise(at * 0.45 + 71.0));
    let cell = floor(under / ${BUBBLES});
    let hashed = iceHash(cell);
    let off = distance(fract(under / ${BUBBLES}), 0.3 + 0.4 * hashed) * ${BUBBLES};
    let size = 0.017 * hashed.x * smoothstep(0.6, 0.85, snowNoise(at * 0.8 + 53.0));
    let bubble = (1.0 - smoothstep(size * 0.6, size + pixel, off)) * step(0.003, size);
    white += close * (0.3 * sheet * sheet + 0.6 * hair + 0.4 * bubble);
    ice *= 1.0 + close * (0.1 + 0.3 * milky) * (snowNoise(at * 14.0) + snowNoise(at * 37.0) - 1.0);
  }
  return mix(ice, vec3f(1.2, 1.3, 1.34), clamp(white, 0.0, 0.95));
}`;
