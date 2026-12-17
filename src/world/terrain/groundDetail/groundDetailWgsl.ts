import {
  BLEND_DEPTH,
  FADE_FROM,
  FADE_TO,
  GROUND_LAYERS,
  HEIGHT_WEIGHT,
  RELIEF_STRENGTH,
} from "./groundLayers";

const f = (value: number): string => value.toFixed(3);

/** `groundDetailGlsl.ts` in WGSL, for WebGPU. Kept line for line alike. */
function layer(index: number): string {
  const { tile, colour } = GROUND_LAYERS[index]!;
  return `
var groundTint${index} = vec3f(1.0);
var groundBend${index} = vec2f(0.0);
var groundRise${index} = -1.0;
if (fragmentInputs.vGroundSurface[${index}] > 0.003 && groundNear > 0.0) {
  let groundAt = fragmentInputs.vPositionW.xz / ${f(tile)};
  let groundStepX = groundDx / ${f(tile)};
  let groundStepY = groundDy / ${f(tile)};
  let groundScan = textureSampleGrad(groundColours, groundColoursSampler, groundAt, ${index}, groundStepX, groundStepY).rgb * 2.0;
  groundTint${index} = mix(vec3f(1.0), groundScan, vec3f(${f(colour)}));
  groundRise${index} = fragmentInputs.vGroundSurface[${index}];
#ifdef GROUNDRELIEF
  let groundRelief = textureSampleGrad(groundReliefs, groundReliefsSampler, groundAt, ${index}, groundStepX, groundStepY).rgb;
  groundBend${index} = groundRelief.xy * 2.0 - 1.0;
  groundRise${index} += groundRelief.z * ${f(HEIGHT_WEIGHT)};
#endif
}`;
}

export const GROUND_DETAIL_WGSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
#ifdef GROUNDDETAIL
attribute groundSurface: vec4f;
varying vGroundSurface: vec4f;
#endif`,
    CUSTOM_VERTEX_MAIN_END: `
#ifdef GROUNDDETAIL
vertexOutputs.vGroundSurface = vertexInputs.groundSurface;
#endif`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `
#ifdef GROUNDDETAIL
varying vGroundSurface: vec4f;
var groundColoursSampler: sampler;
var groundColours: texture_2d_array<f32>;
#ifdef GROUNDRELIEF
var groundReliefsSampler: sampler;
var groundReliefs: texture_2d_array<f32>;
#endif
#endif`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
#ifdef GROUNDDETAIL
let groundNear = 1.0 - smoothstep(${f(FADE_FROM)}, ${f(FADE_TO)}, distance(fragmentInputs.vPositionW, scene.vEyePosition.xyz));
let groundDx = dpdx(fragmentInputs.vPositionW.xz);
let groundDy = dpdy(fragmentInputs.vPositionW.xz);
${GROUND_LAYERS.map((_, index) => layer(index)).join("\n")}
var groundWeight = vec4f(groundRise0, groundRise1, groundRise2, groundRise3);
#ifdef GROUNDRELIEF
let groundTop = max(max(groundWeight.x, groundWeight.y), max(groundWeight.z, groundWeight.w));
groundWeight = max(groundWeight - (groundTop - ${f(BLEND_DEPTH)}), vec4f(0.0));
#else
groundWeight = max(groundWeight, vec4f(0.0));
#endif
groundWeight /= max(dot(groundWeight, vec4f(1.0)), 0.0001);
let groundTint = groundTint0 * groundWeight.x + groundTint1 * groundWeight.y + groundTint2 * groundWeight.z + groundTint3 * groundWeight.w;
baseColor = vec4f(baseColor.rgb * mix(vec3f(1.0), groundTint, vec3f(groundNear)), baseColor.a);
#ifdef GROUNDRELIEF
let groundBend = groundBend0 * groundWeight.x + groundBend1 * groundWeight.y + groundBend2 * groundWeight.z + groundBend3 * groundWeight.w;
let groundAcross = normalize(vec3f(1.0, 0.0, 0.0) - normalW * normalW.x);
let groundAlong = normalize(vec3f(0.0, 0.0, 1.0) - normalW * normalW.z);
normalW = normalize(normalW + (groundAcross * groundBend.x - groundAlong * groundBend.y) * ${f(RELIEF_STRENGTH)} * groundNear);
#endif
#endif`,
  },
};
