import { COVERS_GROUND, SNOW_WHITE } from "./snowCover";
import { FALLEN_WGSL, PRESS_WGSL } from "./deep/fallenSnowShaders";
import { EDGE_AT, MOST_HELD, RAISED_BY, RAISED_FROM } from "./deep/snowSizes";

const f = (value: number): string => value.toFixed(3);
const SNOW_COLOUR = `vec3f(${SNOW_WHITE})`;

/** `snowGroundGlsl.ts` in WGSL, for WebGPU. Kept line for line alike. */
export const SNOW_GROUND_WGSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
#if defined(SNOWRAISED) && defined(VERTEXCOLOR)
${FALLEN_WGSL}
varying vSnowRaised: f32;
#endif
`,
    CUSTOM_VERTEX_UPDATE_WORLDPOS: `
#if defined(SNOWRAISED) && defined(VERTEXCOLOR)
let snowAway = distance(worldPos.xz, uniforms.snowMiddle.xy);
let snowTuck = 0.05 * (1.0 - smoothstep(${f(EDGE_AT - 2)}, ${f(EDGE_AT + 2)}, snowAway));
let snowRaised = max(snowFallenAt(worldPos.xyz) * colorUpdated.a * ${f(MOST_HELD)} - snowTuck, 0.0) * smoothstep(${f(RAISED_FROM)}, ${f(RAISED_BY)}, snowAway);
vertexOutputs.vSnowRaised = snowRaised;
worldPos.y += snowRaised;
#endif
`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `
${FALLEN_WGSL}
${PRESS_WGSL}
#if defined(SNOWRAISED) && defined(VERTEXCOLOR)
varying vSnowRaised: f32;
#endif
fn snowJitter(p: vec2f) -> f32 {
  return fract(sin(dot(floor(p * 0.35), vec2f(12.9898, 78.233))) * 43758.5453) - 0.5;
}
fn snowTakenAt(xz: vec2f) -> vec2f {
  if (distance(xz, uniforms.snowMiddle.xy) < 23.5) { return snowPressAt(xz); }
  return vec2f(0.0);
}
`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
{
  let snowPlace = fragmentInputs.vPositionW;
  let snowTop = snowPlace.y + snowJitter(snowPlace.xz) * 8.0;
  var lowland = snowDeepAt(snowTop);
#ifdef WETGROUND
  lowland *= 0.4 + 1.2 * wetNoise(vec2f(snowPlace.x * 0.18, snowPlace.z * 0.05));
#endif
  var deep = max(lowland, snowCapAt(vec3f(snowPlace.x, snowTop, snowPlace.z)));
  let taken = snowTakenAt(snowPlace.xz);
  if (deep + taken.y > 0.002) {
    let snowUp = select(-1.0, 1.0, fragmentInputs.frontFacing) * normalize(fragmentInputs.vNormalW).y;
#ifdef WETGROUND
    let snowSlope = 1.0 - 0.5 * (1.0 - clamp((snowUp - 0.5) / 0.35, 0.0, 1.0));
#else
#ifdef SNOWFOLIAGE
    let snowSlope = 0.45 * smoothstep(-0.4, 0.2, snowUp);
#else
    let snowSlope = smoothstep(0.35, 0.8, snowUp);
#endif
#endif
#ifdef WETGROUND
    var snowOut = 1.0 - wetUnderRoof(snowPlace.xz);
#if defined(SNOWRAISED) && defined(VERTEXCOLOR)
    snowOut = max(snowOut, smoothstep(0.05, 0.25, fragmentInputs.vSnowRaised));
#endif
    deep = max(deep * snowOut - taken.x, 0.0) + taken.y;
    let snowHere = smoothstep(0.004, ${f(COVERS_GROUND)}, deep) * snowSlope;
    let trodden = 0.0;
#else
    var snowHere = smoothstep(0.004, ${f(COVERS_GROUND)}, deep) * snowSlope;
    let trodden = smoothstep(0.01, 0.04, taken.x) * step(0.05, snowHere);
    snowHere *= 1.0 - 0.1 * trodden;
#endif
    baseColor = vec4f(mix(baseColor.rgb, ${SNOW_COLOUR} * (1.0 - ${f(0.3)} * trodden), snowHere), baseColor.a);
    diffuseColor = mix(diffuseColor, vec3f(1.0), snowHere);
#ifdef GROUNDRELIEF
    normalW = normalize(mix(normalW, normalize(fragmentInputs.vNormalW), snowHere * smoothstep(0.02, 0.2, deep)));
#endif
#ifdef WETSURFACE
    wetAmount *= 1.0 - snowHere;
    wetPuddle *= 1.0 - snowHere;
#endif
  }
}
`,
  },
};
