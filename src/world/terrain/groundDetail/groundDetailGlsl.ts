import {
  BLEND_DEPTH,
  FADE_FROM,
  FADE_TO,
  GROUND_LAYERS,
  HEIGHT_WEIGHT,
  RELIEF_STRENGTH,
} from "./groundLayers";

const f = (value: number): string => value.toFixed(3);

/**
 * The ground's textures, in GLSL. Its twin, `groundDetailWgsl.ts`, must stay
 * line for line alike.
 *
 * Each layer is read only where its surface lies (a share over 0.003) and
 * only nearer than `FADE_TO`, so most of the ground reads one layer, and the
 * far ground none. Reads inside those branches use
 * `textureGrad` with the step across the pixel taken outside them: WGSL refuses
 * an ordinary read in a branch, and mipmapping needs that step.
 *
 * The colour layer is a ratio to the ground's own vertex colour, so it only
 * adds light and dark and averages to exactly 1 far off: nothing changes the
 * island's palette, and the far ground is the colour it always was.
 *
 * With `GROUNDRELIEF` (High), the higher texel wins where surfaces meet, and
 * the scans' bumps tilt `normalW` before any light reads it. Mapping is from
 * straight above: across is +x, and the strips' "up the image" is -z.
 */
function layer(index: number): string {
  const { tile, colour } = GROUND_LAYERS[index]!;
  return `
vec3 groundTint${index} = vec3(1.0);
vec2 groundBend${index} = vec2(0.0);
float groundRise${index} = -1.0;
if (vGroundSurface[${index}] > 0.003 && groundNear > 0.0) {
  vec3 groundAt = vec3(vPositionW.xz / ${f(tile)}, ${index}.0);
  vec2 groundStepX = groundDx / ${f(tile)};
  vec2 groundStepY = groundDy / ${f(tile)};
  vec3 groundScan = textureGrad(groundColours, groundAt, groundStepX, groundStepY).rgb * 2.0;
  groundTint${index} = mix(vec3(1.0), groundScan, ${f(colour)});
  groundRise${index} = vGroundSurface[${index}];
#ifdef GROUNDRELIEF
  vec3 groundRelief = textureGrad(groundReliefs, groundAt, groundStepX, groundStepY).rgb;
  groundBend${index} = groundRelief.xy * 2.0 - 1.0;
  groundRise${index} += groundRelief.z * ${f(HEIGHT_WEIGHT)};
#endif
}`;
}

export const GROUND_DETAIL_GLSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
#ifdef GROUNDDETAIL
attribute vec4 groundSurface;
varying vec4 vGroundSurface;
#endif`,
    CUSTOM_VERTEX_MAIN_END: `
#ifdef GROUNDDETAIL
vGroundSurface = groundSurface;
#endif`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `
#ifdef GROUNDDETAIL
varying vec4 vGroundSurface;
uniform highp sampler2DArray groundColours;
#ifdef GROUNDRELIEF
uniform highp sampler2DArray groundReliefs;
#endif
#endif`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
#ifdef GROUNDDETAIL
float groundNear = 1.0 - smoothstep(${f(FADE_FROM)}, ${f(FADE_TO)}, distance(vPositionW, vEyePosition.xyz));
vec2 groundDx = dFdx(vPositionW.xz);
vec2 groundDy = dFdy(vPositionW.xz);
${GROUND_LAYERS.map((_, index) => layer(index)).join("\n")}
vec4 groundWeight = vec4(groundRise0, groundRise1, groundRise2, groundRise3);
#ifdef GROUNDRELIEF
float groundTop = max(max(groundWeight.x, groundWeight.y), max(groundWeight.z, groundWeight.w));
groundWeight = max(groundWeight - (groundTop - ${f(BLEND_DEPTH)}), 0.0);
#else
groundWeight = max(groundWeight, 0.0);
#endif
groundWeight /= max(dot(groundWeight, vec4(1.0)), 0.0001);
vec3 groundTint = groundTint0 * groundWeight.x + groundTint1 * groundWeight.y + groundTint2 * groundWeight.z + groundTint3 * groundWeight.w;
baseColor.rgb *= mix(vec3(1.0), groundTint, groundNear);
#ifdef GROUNDRELIEF
vec2 groundBend = groundBend0 * groundWeight.x + groundBend1 * groundWeight.y + groundBend2 * groundWeight.z + groundBend3 * groundWeight.w;
vec3 groundAcross = normalize(vec3(1.0, 0.0, 0.0) - normalW * normalW.x);
vec3 groundAlong = normalize(vec3(0.0, 0.0, 1.0) - normalW * normalW.z);
normalW = normalize(normalW + (groundAcross * groundBend.x - groundAlong * groundBend.y) * ${f(RELIEF_STRENGTH)} * groundNear);
#endif
#endif`,
  },
};
