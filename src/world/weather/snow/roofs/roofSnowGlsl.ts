import { SNOW_NOISE_GLSL } from "../deep/snowNoiseShaders";
import { FALLEN_GLSL } from "../deep/fallenSnowShaders";
import { SNOW_WHITE } from "../snowCover";

/** Metres the edge of the snow is rounded over at most, and its share of a thinner cover. */
export const WIDEST_LIP = 0.3;
export const LIP_SHARE = 0.6;
/** Metres its sides stand out past the roof's own edge: in one plane with it, the two flicker. */
export const STANDS_OUT = 0.015;
/** Metres either side of the ridge the snow is rounded over at most, and for each metre of its depth. */
export const RIDGE_ROUND = 0.8;
export const RIDGE_SHARE = 1.2;
/** Metres a thin cover is kept under the roof, which is painted white itself, and the depths it comes out over. */
export const TUCKED = 0.06;
export const TUCKED_UNDER = 0.04;
export const CLEAR_FROM = 0.12;

const f = (value: number): string => value.toFixed(3);

/**
 * The snow on the roofs, for WebGL. `roofSnowWgsl.ts` is this in WGSL, line
 * for line.
 *
 * It stands as deep as the snow beside the house: the same depth, held by the
 * same rule (`snowHold`). Its edges stand upright over the eaves with a round
 * lip, and it lies round over the ridge.
 */
export const ROOF_SNOW_GLSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
attribute vec4 roofLip;
attribute vec4 roofRidge;
varying float vRoofWall;
${FALLEN_GLSL}
`,
    CUSTOM_VERTEX_UPDATE_WORLDPOS: `
float roofFell = snowDeepAt(0.0) * roofLip.z;
float roofLip0 = min(${f(WIDEST_LIP)}, ${f(LIP_SHARE)} * roofFell);
vec2 roofOnLip = step(vec2(0.5), abs(roofLip.xy));
vec2 roofTurn = (abs(roofLip.xy) - 1.0) * 1.570796 * roofOnLip;
vec2 roofOut = cos(roofTurn) * roofOnLip * sign(roofLip.xy);
vec2 roofUp = mix(vec2(1.0), sin(roofTurn), roofOnLip);
worldPos.xz -= sign(roofLip.xy) * roofOnLip * (roofLip0 * (1.0 - cos(roofTurn)) - ${f(STANDS_OUT)});
float roofAcross = (roofRidge.y > 0.5 ? worldPos.z : worldPos.x) - roofRidge.x;
float roofSoft = min(${f(RIDGE_ROUND)}, ${f(RIDGE_SHARE)} * roofFell) + 0.001;
float roofDrop = abs(roofAcross) < roofSoft ? 0.5 * (roofAcross * roofAcross / roofSoft + roofSoft) : abs(roofAcross);
float roofRise = roofFell - ${f(TUCKED)} * (1.0 - smoothstep(${f(TUCKED_UNDER)}, ${f(CLEAR_FROM)}, roofFell));
float roofFoot = roofRidge.w - abs(roofAcross) * roofRidge.z - ${f(TUCKED)};
float roofTop = roofRidge.w - roofDrop * roofRidge.z + roofRise - roofLip0 * (1.0 - roofUp.x * roofUp.y);
worldPos.y = mix(roofFoot, max(roofTop, roofFoot), roofLip.w);
float roofLean = roofRidge.z * clamp(roofAcross / roofSoft, -1.0, 1.0);
vec3 roofUpward = normalize(roofRidge.y > 0.5 ? vec3(0.0, 1.0, roofLean) : vec3(roofLean, 1.0, 0.0));
vNormalW = normalize(vec3(roofOut.x, 0.0, roofOut.y) + roofUpward * (roofUp.x * roofUp.y + 0.001));
vRoofWall = 1.0 - roofUp.x * roofUp.y;
`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `
varying float vRoofWall;
${SNOW_NOISE_GLSL}
`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
// A cut side shows the snowfalls it is made of, and light that went through snow comes out blue.
float roofSide = smoothstep(0.5, 1.0, vRoofWall);
float roofLayer = snowNoise(vec2(vPositionW.y * 17.0, dot(vPositionW.xz, vec2(0.7, 0.4))));
baseColor.rgb = vec3(${SNOW_WHITE}) * (1.0 - 0.15 * roofSide * roofLayer) * mix(vec3(1.0), vec3(0.84, 0.91, 0.98), roofSide);
diffuseColor = vec3(1.0);
`,
    CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
float roofFar = distance(vPositionW, vEyePosition.xyz);
vec2 roofTilt = snowLumps(vec2(vPositionW.x * 2.6, vPositionW.z * 0.8)) * 0.16 * (1.0 - smoothstep(30.0, 60.0, roofFar));
roofTilt += snowLumps(vPositionW.xz * 13.0) * 0.10 * (1.0 - smoothstep(6.0, 18.0, roofFar));
normalW = normalize(normalW - vec3(roofTilt.x, 0.0, roofTilt.y));
`,
  },
};
