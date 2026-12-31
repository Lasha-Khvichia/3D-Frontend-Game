import {
  COARSE,
  COARSE_FROM,
  FINE,
  HEIGHT_CHANGES,
  HEIGHTS,
  LIGHTEST,
  SHEET,
  SIDES,
  UNDER_FOOT,
} from "./farPictureLayout";
import { BARE_CUT, CLUMP, f, KEEPS, ROUND, TURN } from "./farTreeGlsl";

/** `FAR_TREE_GLSL` in WGSL, for WebGPU. Kept line for line alike. */
export const FAR_TREE_WGSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
varying vFarUv: vec2f;
varying vFarLeaf: vec4f;
varying vFarBark: vec4f;`,
    CUSTOM_VERTEX_UPDATE_WORLDPOS: `
{
  let farFoot = finalWorld[3].xyz;
  let farShape = i32(finalWorld[0].z + 0.5);
  let farTo = uniforms.farEye.xyz - farFoot;
  let farLevel = max(length(farTo.xz), 0.001);
  let farShown = smoothstep(uniforms.farRange.x, uniforms.farRange.y, length(farTo));
  let farOut = vec3f(farTo.x / farLevel, 0.0, farTo.z / farLevel);
  let farRise = atan2(farTo.y, farLevel);
  let farTier = step(${f(HEIGHT_CHANGES[0])}, farRise) + step(${f(HEIGHT_CHANGES[1])}, farRise);
  let farLean = select(select(${f(HEIGHTS[2])}, ${f(HEIGHTS[1])}, farTier < 1.5), ${f(HEIGHTS[0])}, farTier < 0.5);
  let farTurns = floor((atan2(farTo.x, farTo.z) - finalWorld[0].y) / ${f(TURN)} + 0.5);
  let farSide = farTurns - ${f(SIDES)} * floor(farTurns / ${f(SIDES)});
  let farRight = vec3f(-farOut.z, 0.0, farOut.x);
  let farUp = vec3f(-farOut.x * sin(farLean), cos(farLean), -farOut.z * sin(farLean));
  let farCorner = vertexInputs.position.xy;
  // Too near for a picture, and drawn as a tree instead: no size at all.
  let farHalf = uniforms.farBark[farShape].w * finalWorld[0].x * 0.5 * step(0.001, farShown);
  let farMiddle = farFoot + vec3f(0.0, farHalf * ${f(1 - 2 * UNDER_FOOT)}, 0.0);
  worldPos = vec4f(farMiddle + (farRight * farCorner.x + farUp * farCorner.y) * farHalf, 1.0);
  vertexOutputs.vNormalW = normalize(farRight * farCorner.x * ${f(ROUND.side)} + farUp * (farCorner.y * ${f(ROUND.up)} + ${f(ROUND.lift)}) + farOut * ${f(ROUND.out)});
  // Its place in the sheet, which counts from the top: fine pictures first, then the others in smaller squares.
  let farFine = farTier < 0.5;
  let farAt = select(f32(farShape) * ${f(SIDES * 2)} + (farTier - 1.0) * ${f(SIDES)} + farSide, f32(farShape) * ${f(SIDES)} + farSide, farFine);
  let farWide = select(${f(COARSE)}, ${f(FINE)}, farFine);
  let farAcross = select(${f(SHEET.wide / COARSE)}, ${f(SHEET.wide / FINE)}, farFine);
  let farSquare = vec2f(farAt - farAcross * floor(farAt / farAcross), floor(farAt / farAcross));
  vertexOutputs.vFarUv = ((farSquare + vec2f(0.5 + farCorner.x * 0.5, 0.5 - farCorner.y * 0.5)) * farWide + vec2f(0.0, select(${f(COARSE_FROM)}, 0.0, farFine))) / vec2f(${f(SHEET.wide)}, ${f(SHEET.high)});
  vertexOutputs.vFarLeaf = vec4f(uniforms.farLeaf[farShape].rgb * finalWorld[1].xyz, uniforms.farLeaf[farShape].w);
  vertexOutputs.vFarBark = vec4f(uniforms.farBark[farShape].rgb, farShown);
}`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `
varying vFarUv: vec2f;
varying vFarLeaf: vec4f;
varying vFarBark: vec4f;
var farPicturesSampler: sampler;
var farPictures: texture_2d<f32>;
fn farHash(p: vec2f) -> f32 {
  var q = fract(vec3f(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
{
  let farTexel = fragmentInputs.vFarUv * vec2f(${f(SHEET.wide)}, ${f(SHEET.high)});
  let farAcross = dpdx(farTexel);
  let farDown = dpdy(farTexel);
  let farSmall = max(0.0, 0.5 * log2(max(dot(farAcross, farAcross), dot(farDown, farDown))));
  let farSeen = textureSample(farPictures, farPicturesSampler, fragmentInputs.vFarUv).rgb;
  let farStill = clamp((fragmentInputs.vFarLeaf.a * 1.4 - farHash(floor(farTexel * ${f(CLUMP)}))) * 2.5, 0.0, 1.0);
  let farLeafy = farSeen.r * farStill;
  let farWood = farSeen.b * (1.0 - farLeafy);
  let farCover = farLeafy + farWood;
  // Bare twigs are thinner than a texel. Cut at one number they close into a ball or leave a stick.
  let farGrain = mix(${f(BARE_CUT.least)}, ${f(BARE_CUT.most)}, farHash(floor(farTexel / exp2(floor(farSmall)))));
  if (farCover * (1.0 + farSmall * ${f(KEEPS)} * farStill) < mix(farGrain, 0.45, farStill) || farHash(fragmentInputs.position.xy) >= fragmentInputs.vFarBark.a) { discard; }
  baseColor = vec4f((fragmentInputs.vFarLeaf.rgb * farLeafy + fragmentInputs.vFarBark.rgb * farWood) * farSeen.g * ${f(LIGHTEST)} / max(farCover, 0.001), baseColor.a);
  diffuseColor = vec3f(1.0);
}`,
  },
};
