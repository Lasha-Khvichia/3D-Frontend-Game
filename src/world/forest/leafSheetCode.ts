import { SHEET_HIGH, SHEET_WIDE } from "./leafSheet";

const f = (value: number): string => value.toFixed(3);
/** Cover kept for each halving of the picture, for leaves and for twigs: thin things must not melt away with distance. */
const KEEPS = { leaf: 0.1, twig: 0.45 } as const;
/** How much of a point a bare twig has to cover to be drawn. */
const TWIG = 0.4;
/** A twig is drawn on a flat card: one seen this nearly from its edge is a line, and is left out. */
const EDGE_ON = 0.42;
/** One leaf stands out from the next by this much more than in the painting, about its usual lightness. */
const CONTRAST = 1.7;
const USUAL = 0.84;
/** How much a leaf's blue gives way where its red is over its green. */
const WARMTH = 1.5;

/**
 * Leaves and twigs out of the leaf sheet's four numbers (`leafSheet.ts`), in
 * GLSL. Its twin below is the same in WGSL, line for line.
 *
 * It takes over from the material where the picture has been read and
 * multiplied by the vertex colour, which holds the crown's own shade and the
 * tree's tint. `leafLook.x` is the number under which a leaf has fallen, and
 * `.y` the share still hanging: what is kept for the distance must shrink with
 * it, or a far tree would hold on to its leaves all winter.
 */
export const LEAF_SHEET_GLSL = {
  CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
{
  vec3 leafShade = max(vColor.rgb, vec3(0.01));
  vec3 leafSeen = baseColor.rgb / leafShade;
  vec2 leafTexel = vDiffuseUV * vec2(${f(SHEET_WIDE)}, ${f(SHEET_HIGH)});
  vec2 leafAcross = dFdx(leafTexel);
  vec2 leafDown = dFdy(leafTexel);
  float leafSmall = max(0.0, 0.5 * log2(max(dot(leafAcross, leafAcross), dot(leafDown, leafDown))));
  float leafFacing = abs(dot(normalize(cross(dFdx(vPositionW), dFdy(vPositionW))), viewDirectionW));
  float leafWhole = smoothstep(0.0, ${f(EDGE_ON)}, leafFacing);
  bool leafOn = baseColor.a * leafWhole * (1.0 + leafSmall * leafLook.y * ${f(KEEPS.leaf)}) >= leafLook.x;
  if (!leafOn && leafSeen.b * leafWhole * (1.0 + leafSmall * ${f(KEEPS.twig)}) < ${f(TWIG)}) discard;
  vec2 leafLight = max(${f(USUAL)} + (leafSeen.rg * 2.0 - ${f(USUAL)}) * ${f(CONTRAST)}, vec2(0.05));
  float leafBlue = max(leafLight.g - (leafLight.r - leafLight.g) * ${f(WARMTH)}, 0.0);
  baseColor.rgb = (leafOn ? vec3(leafLight, leafBlue) : leafTwig.rgb) * leafShade;
  diffuseColor = leafOn ? diffuseColor : vec3(1.0);
}`,
};

/** `LEAF_SHEET_GLSL` in WGSL, for WebGPU. Kept line for line alike. */
export const LEAF_SHEET_WGSL = {
  CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
{
  let leafShade = max(fragmentInputs.vColor.rgb, vec3f(0.01));
  let leafSeen = baseColor.rgb / leafShade;
  let leafTexel = fragmentInputs.vDiffuseUV * vec2f(${f(SHEET_WIDE)}, ${f(SHEET_HIGH)});
  let leafAcross = dpdx(leafTexel);
  let leafDown = dpdy(leafTexel);
  let leafSmall = max(0.0, 0.5 * log2(max(dot(leafAcross, leafAcross), dot(leafDown, leafDown))));
  let leafFacing = abs(dot(normalize(cross(dpdx(fragmentInputs.vPositionW), dpdy(fragmentInputs.vPositionW))), viewDirectionW));
  let leafWhole = smoothstep(0.0, ${f(EDGE_ON)}, leafFacing);
  let leafOn = baseColor.a * leafWhole * (1.0 + leafSmall * uniforms.leafLook.y * ${f(KEEPS.leaf)}) >= uniforms.leafLook.x;
  if (!leafOn && leafSeen.b * leafWhole * (1.0 + leafSmall * ${f(KEEPS.twig)}) < ${f(TWIG)}) { discard; }
  let leafLight = max(${f(USUAL)} + (leafSeen.rg * 2.0 - ${f(USUAL)}) * ${f(CONTRAST)}, vec2f(0.05));
  let leafBlue = max(leafLight.g - (leafLight.r - leafLight.g) * ${f(WARMTH)}, 0.0);
  baseColor = vec4f(select(uniforms.leafTwig.rgb, vec3f(leafLight, leafBlue), leafOn) * leafShade, baseColor.a);
  diffuseColor = select(vec3f(1.0), diffuseColor, leafOn);
}`,
};
