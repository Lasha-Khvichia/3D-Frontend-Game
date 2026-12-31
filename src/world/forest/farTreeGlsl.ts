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
import { FOREST_SHAPES } from "./forestShapes";

export const f = (value: number): string => value.toFixed(5);
/** Shapes there are pictures of. */
export const SHAPES = FOREST_SHAPES.length;
export const TURN = (Math.PI * 2) / SIDES;
/** How far a tree's light goes round it: to the side, up and down, and towards whoever looks. */
export const ROUND = { side: 0.85, up: 0.6, lift: 0.62, out: 0.5 } as const;
/** Cover kept for each halving of the picture: thin crowns must not melt away with distance. */
export const KEEPS = 0.34;
/** How much of a point bare wood has to cover to be drawn: between the two, from grain to grain of the picture. */
export const BARE_CUT = { least: 0.24, most: 0.7 } as const;
/** Clumps of leaves to a texel, that go or stay together in autumn. */
export const CLUMP = 0.16;

/**
 * A far tree, in GLSL: one flat picture of it, turned to the eye. Its twin is
 * `farTreeWgsl.ts`.
 *
 * An instance's matrix is not a matrix here. Its first row is the tree's size,
 * turn and shape, its second the tree's own shade, its last the foot. The
 * corners are put where they belong at the point where the material would
 * have used the matrix, so fog, mist, cloud shadow, frost and snow all still
 * see a tree that stands in the world.
 *
 * The quad leans back by as much as the viewer the picture was painted for
 * was above it, not by as much as this one is: that keeps its foot on the
 * ground. Its light is a round crown's, not a flat board's.
 */
export const FAR_TREE_GLSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
varying vec2 vFarUv;
varying vec4 vFarLeaf;
varying vec4 vFarBark;`,
    CUSTOM_VERTEX_UPDATE_WORLDPOS: `
{
  vec3 farFoot = finalWorld[3].xyz;
  int farShape = int(finalWorld[0].z + 0.5);
  vec3 farTo = farEye.xyz - farFoot;
  float farLevel = max(length(farTo.xz), 0.001);
  float farShown = smoothstep(farRange.x, farRange.y, length(farTo));
  vec3 farOut = vec3(farTo.x / farLevel, 0.0, farTo.z / farLevel);
  float farRise = atan(farTo.y, farLevel);
  float farTier = step(${f(HEIGHT_CHANGES[0])}, farRise) + step(${f(HEIGHT_CHANGES[1])}, farRise);
  float farLean = farTier < 0.5 ? ${f(HEIGHTS[0])} : farTier < 1.5 ? ${f(HEIGHTS[1])} : ${f(HEIGHTS[2])};
  float farSide = mod(floor((atan(farTo.x, farTo.z) - finalWorld[0].y) / ${f(TURN)} + 0.5), ${f(SIDES)});
  vec3 farRight = vec3(-farOut.z, 0.0, farOut.x);
  vec3 farUp = vec3(-farOut.x * sin(farLean), cos(farLean), -farOut.z * sin(farLean));
  // Too near for a picture, and drawn as a tree instead: no size at all.
  float farHalf = farBark[farShape].w * finalWorld[0].x * 0.5 * step(0.001, farShown);
  vec3 farMiddle = farFoot + vec3(0.0, farHalf * ${f(1 - 2 * UNDER_FOOT)}, 0.0);
  worldPos = vec4(farMiddle + (farRight * position.x + farUp * position.y) * farHalf, 1.0);
  vNormalW = normalize(farRight * position.x * ${f(ROUND.side)} + farUp * (position.y * ${f(ROUND.up)} + ${f(ROUND.lift)}) + farOut * ${f(ROUND.out)});
  // Its place in the sheet, which counts from the top: fine pictures first, then the others in smaller squares.
  bool farFine = farTier < 0.5;
  float farAt = farFine ? float(farShape) * ${f(SIDES)} + farSide : float(farShape) * ${f(SIDES * 2)} + (farTier - 1.0) * ${f(SIDES)} + farSide;
  float farWide = farFine ? ${f(FINE)} : ${f(COARSE)};
  float farAcross = farFine ? ${f(SHEET.wide / FINE)} : ${f(SHEET.wide / COARSE)};
  vec2 farSquare = vec2(mod(farAt, farAcross), floor(farAt / farAcross));
  vFarUv = ((farSquare + vec2(0.5 + position.x * 0.5, 0.5 - position.y * 0.5)) * farWide + vec2(0.0, farFine ? 0.0 : ${f(COARSE_FROM)})) / vec2(${f(SHEET.wide)}, ${f(SHEET.high)});
  vFarLeaf = vec4(farLeaf[farShape].rgb * finalWorld[1].xyz, farLeaf[farShape].w);
  vFarBark = vec4(farBark[farShape].rgb, farShown);
}`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `
varying vec2 vFarUv;
varying vec4 vFarLeaf;
varying vec4 vFarBark;
uniform sampler2D farPictures;
float farHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
{
  vec2 farTexel = vFarUv * vec2(${f(SHEET.wide)}, ${f(SHEET.high)});
  float farSmall = max(0.0, 0.5 * log2(max(dot(dFdx(farTexel), dFdx(farTexel)), dot(dFdy(farTexel), dFdy(farTexel)))));
  vec3 farSeen = texture2D(farPictures, vFarUv).rgb;
  float farStill = clamp((vFarLeaf.a * 1.4 - farHash(floor(farTexel * ${f(CLUMP)}))) * 2.5, 0.0, 1.0);
  float farLeafy = farSeen.r * farStill;
  float farWood = farSeen.b * (1.0 - farLeafy);
  float farCover = farLeafy + farWood;
  // Bare twigs are thinner than a texel. Cut at one number they close into a ball or leave a stick.
  float farGrain = mix(${f(BARE_CUT.least)}, ${f(BARE_CUT.most)}, farHash(floor(farTexel / exp2(floor(farSmall)))));
  if (farCover * (1.0 + farSmall * ${f(KEEPS)} * farStill) < mix(farGrain, 0.45, farStill) || farHash(gl_FragCoord.xy) >= vFarBark.a) discard;
  baseColor.rgb = (vFarLeaf.rgb * farLeafy + vFarBark.rgb * farWood) * farSeen.g * ${f(LIGHTEST)} / max(farCover, 0.001);
  diffuseColor = vec3(1.0);
}`,
  },
};
