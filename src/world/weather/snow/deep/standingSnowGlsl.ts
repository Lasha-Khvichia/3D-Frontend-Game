import { SNOW_WHITE } from "../snowCover";
import { FALLEN_GLSL, PRESS_GLSL } from "./fallenSnowShaders";
import {
  BED_LOWEST,
  BED_SAMPLES,
  BED_SPACING,
  BED_UNIT,
  EDGE_AT,
  EDGE_FROM,
  HOLD_UNIT,
} from "./snowSizes";

const f = (value: number): string => value.toFixed(6);

/**
 * The snow round the player, for WebGL. `standingSnowWgsl.ts` is this in WGSL,
 * line for line.
 *
 * Every corner stands at the ground's height plus the snow that is there: what
 * fell and is held, less what is gone, plus what is piled. The pixels read the
 * same map more finely, so a boot print has its shape, its shaded side and its
 * own shadow though the mesh is coarser than it further off.
 */
export const STANDING_SNOW_GLSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
uniform highp sampler2D snowBed;
uniform highp sampler2D snowSlopes;
${PRESS_GLSL}
${FALLEN_GLSL}
varying vec3 vSnowLies;
vec2 snowBedSample(vec2 cell) {
  vec4 b = floor(texture2D(snowBed, (mod(cell, ${f(BED_SAMPLES)}) + 0.5) / ${f(BED_SAMPLES)}) * 255.0 + 0.5);
  float high = floor(b.z / 16.0);
  return vec2((b.x * 4096.0 + b.y * 16.0 + high) * ${f(BED_UNIT)} + ${f(BED_LOWEST)}, ((b.z - high * 16.0) * 256.0 + b.w) * ${f(HOLD_UNIT)});
}
`,
    CUSTOM_VERTEX_UPDATE_WORLDPOS: `
vec2 snowCell = floor(worldPos.xz / ${f(BED_SPACING)});
vec2 snowPart = worldPos.xz / ${f(BED_SPACING)} - snowCell;
vec2 snowNear = mix(snowBedSample(snowCell), snowBedSample(snowCell + vec2(1.0, 0.0)), snowPart.x);
vec2 snowBeyond = mix(snowBedSample(snowCell + vec2(0.0, 1.0)), snowBedSample(snowCell + vec2(1.0, 1.0)), snowPart.x);
vec2 snowUnder = mix(snowNear, snowBeyond, snowPart.y);
float snowFell = snowFallenAt(vec3(worldPos.x, snowUnder.x, worldPos.z));
vec4 snowRises = texture2D(snowSlopes, (worldPos.xz / ${f(BED_SPACING)} + 0.5) / ${f(BED_SAMPLES)});
vSnowLies = vec3(snowFell * snowUnder.y, snowRises.xy + snowRises.zw * snowFell);
vec2 snowTaken = snowPressAt(worldPos.xz);
float snowEdge = smoothstep(${f(EDGE_FROM)}, ${f(EDGE_AT)}, distance(worldPos.xz, snowMiddle.xy));
worldPos.y = snowUnder.x + max(vSnowLies.x - snowTaken.x, 0.0) + snowTaken.y - 0.3 * snowEdge;
vNormalW = normalize(vec3(-vSnowLies.y, 1.0, -vSnowLies.z));
`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `
${PRESS_GLSL}
varying vec3 vSnowLies;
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
}
/** The lean of a cut wall's grain, at a place along it and up it. */
vec2 snowGrain(vec2 p, float close) {
  return snowLumps(p * 9.0) * 0.9 + snowLumps(p * vec2(26.0, 34.0)) * 0.5 * close;
}
/** Metres of snow standing at a place near this pixel. */
float snowStandsAt(vec2 xz) {
  vec2 taken = snowPressAt(xz);
  return max(vSnowLies.x - taken.x, 0.0) + taken.y;
}
`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
vec2 snowXz = vPositionW.xz;
vec2 snowTaken = snowPressAt(snowXz);
float snowStands = max(vSnowLies.x - snowTaken.x, 0.0) + snowTaken.y;
float snowTrod = smoothstep(0.004, 0.03, snowTaken.x);
// Thin snow lies in the same patches the far ground is painted in (snowGroundGlsl.ts).
float snowPatchy = mix(0.4 + 1.2 * snowNoise(vec2(snowXz.x * 0.18, snowXz.y * 0.05)), 1.0, smoothstep(0.06, 0.2, vSnowLies.x));
float snowCover = smoothstep(0.004, 0.05, snowStands * snowPatchy) + 0.7 * snowTrod * smoothstep(0.004, 0.016, snowStands);
// It ends in single grains, not in a line.
if (smoothstep(0.5, 0.95, snowCover) <= snowHash(floor(snowXz * 70.0))) discard;
float snowFar = distance(vPositionW, vEyePosition.xyz);
float snowStep = 0.018 + 0.0016 * snowFar;
vec2 snowRise = vec2(
  snowStandsAt(snowXz + vec2(snowStep, 0.0)) - snowStandsAt(snowXz - vec2(snowStep, 0.0)),
  snowStandsAt(snowXz + vec2(0.0, snowStep)) - snowStandsAt(snowXz - vec2(0.0, snowStep))) / (2.0 * snowStep);
vec4 snowRound = vec4(
  snowStandsAt(snowXz + vec2(0.21, 0.13)), snowStandsAt(snowXz + vec2(-0.13, 0.21)),
  snowStandsAt(snowXz + vec2(-0.21, -0.13)), snowStandsAt(snowXz + vec2(0.13, -0.21)));
float snowSunlit = 1.0;
float snowOpen = 1.0;
if (dot(abs(snowRound - vSnowLies.x), vec4(1.0)) + snowTaken.x + snowTaken.y > 0.002) {
  snowOpen = 1.0 / (1.0 + 1.5 * dot(max(snowRound - snowStands, vec4(0.0)), vec4(1.0)));
  // Towards the sun or the moon: whatever stands higher than the light's way throws its shadow here.
  float snowLevel = max(length(snowSun.xz), 0.05);
  vec2 snowWay = snowSun.xz / snowLevel;
  float snowClimb = max(snowSun.y, 0.02) / snowLevel - dot(vSnowLies.yz, snowWay);
  float snowBlocked = 0.0;
  float snowGone = 0.03;
  for (int i = 0; i < 8; i++) {
    float over = snowStandsAt(snowXz + snowWay * snowGone) - snowStands - snowClimb * snowGone;
    snowBlocked = max(snowBlocked, over / (0.012 + 0.12 * snowGone));
    snowGone *= 1.75;
  }
  snowSunlit = 1.0 - clamp(snowBlocked, 0.0, 1.0) * (1.0 - smoothstep(14.0, 20.0, snowFar));
}
vec2 snowTilt = vSnowLies.yz + snowRise;
float snowClose = 1.0 - smoothstep(2.0, 9.0, snowFar);
snowTilt += snowLumps(snowXz * 38.0) * 0.22 * snowClose;
// A wall of snow glows with the light that comes through it: it is never as dark as its slope.
snowTilt /= 1.0 + 0.4 * length(snowTilt);
snowTilt += snowLumps(snowXz * 13.0) * (0.10 + 0.5 * snowTrod) * (1.0 - smoothstep(5.0, 16.0, snowFar));
// The wind's small ridges, on snow nobody has touched.
snowTilt += snowLumps(vec2(snowXz.x * 2.6, snowXz.y * 0.8)) * 0.16 * (1.0 - snowTrod) * (1.0 - smoothstep(14.0, 24.0, snowFar));
// A cut wall shows its grain and the snowfalls it is made of. Its lumps are laid
// along the wall and up it: laid over the ground, they would run down it as folds.
float snowWall = smoothstep(0.9, 2.5, length(snowRise));
vec2 snowFace = abs(snowRise) / max(length(snowRise), 0.001) * snowWall;
vec2 snowAlongX = snowGrain(vec2(snowXz.x, vPositionW.y), snowClose) * snowFace.y;
vec2 snowAlongZ = snowGrain(vec2(snowXz.y, vPositionW.y), snowClose) * snowFace.x;
snowTilt += vec2(snowAlongX.x, snowAlongZ.x);
float snowLayer = snowNoise(vec2(vPositionW.y * 17.0, dot(snowXz, vec2(0.7, 0.4))));
float snowBright = (1.0 - 0.15 * snowWall * snowLayer) * (1.0 - 0.05 * snowTrod);
// Light that has gone through snow comes out blue, so the deeper in, the bluer.
baseColor.rgb = vec3(${SNOW_WHITE}) * snowBright * mix(vec3(0.62, 0.76, 0.94), vec3(1.0), snowOpen);
diffuseColor = vec3(1.0);
`,
    CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
normalW = normalize(vec3(-snowTilt.x, 1.0 + snowAlongX.y + snowAlongZ.y, -snowTilt.y));
`,
    CUSTOM_FRAGMENT_BEFORE_FOG: `
// Sunlight soaks into snow and comes out of its shaded sides, blue: a hole in it is never black.
float snowShaded = 1.0 - snowSunlit * clamp(1.5 * dot(normalW, snowSun.xyz), 0.0, 1.0);
color.rgb += vec3(0.25, 0.33, 0.45) * snowBright * snowSun.w * snowShaded * max(snowWall, 1.0 - snowOpen) * (0.55 + 0.45 * snowOpen);
// Single crystals that happen to mirror the light into the eye: they come and go as it moves.
if (snowClose > 0.0 && snowSun.w > 0.01) {
  vec2 snowGrid = (snowXz + vPositionW.y * vec2(0.83, 0.57)) * 170.0;
  vec2 snowCrystal = floor(snowGrid);
  float snowTurn = fract(snowHash(snowCrystal) * 13.0 + dot(viewDirectionW, vec3(2.3, 1.7, 2.9)) * (1.0 + snowHash(snowCrystal + 5.5)));
  color.rgb += smoothstep(0.985, 1.0, snowTurn) * step(0.8, snowHash(snowCrystal + 9.1)) * snowClose * snowSunlit * snowSun.w * smoothstep(0.5, 0.2, distance(fract(snowGrid), vec2(0.5)));
}
`,
    ...sunlitOnly(
      (index) => `diffuse${index}.rgb *= mix(vec3(0.2, 0.3, 0.46), vec3(1.0), snowSunlit);`,
    ),
  },
};

/** Code for each of the lights a material can take that is a sun or a moon. */
export function sunlitOnly(body: (index: number) => string): Record<string, string> {
  const code: Record<string, string> = {};
  for (let index = 0; index < 8; index += 1) {
    code[`CUSTOM_LIGHT${index}_COLOR`] = `#ifdef DIRLIGHT${index}\n${body(index)}\n#endif`;
  }
  return code;
}
