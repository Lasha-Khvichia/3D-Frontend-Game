/** Lumps in the snow's surface, in both shader languages: a hash, smooth noise from it, and which way it leans. */
export const SNOW_NOISE_GLSL = `
float snowHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float snowNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 t = fract(p);
  t = t * t * (3.0 - 2.0 * t);
  float low = mix(snowHash(cell), snowHash(cell + vec2(1.0, 0.0)), t.x);
  float high = mix(snowHash(cell + vec2(0.0, 1.0)), snowHash(cell + vec2(1.0, 1.0)), t.x);
  return mix(low, high, t.y);
}
/** Which way a field of lumps leans here: its rise along x and z. */
vec2 snowLumps(vec2 p) {
  float here = snowNoise(p);
  return vec2(snowNoise(p + vec2(0.35, 0.0)) - here, snowNoise(p + vec2(0.0, 0.35)) - here);
}`;

export const SNOW_NOISE_WGSL = `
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
}`;
