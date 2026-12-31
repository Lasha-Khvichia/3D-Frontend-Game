/**
 * Each blade's own shade, worked out from where its root stands.
 *
 * `finalWorld[3]` is a thin instance's place, so the shade is hashed from the
 * ground like the blade itself is, costs no upload, and a blade keeps its
 * shade as the grass patch moves with the player. Three things vary:
 *
 * - every blade is a little lighter or darker than its neighbours;
 * - about one in seven is a dry, straw-coloured blade;
 * - the meadow runs in patches some thirty metres across, lusher and bluer in
 *   some, warmer and drier in others, so a field is not one flat green.
 *
 * Multiplied into the blade's colour, after the season has set it.
 *
 * In a forest's shade every blade is darker as well. `GrassField` makes a blade
 * narrower by how shaded it is, and its width is read back off its matrix here.
 *
 * The far edge of a patch is thinned out here too. From the ground a patch's
 * square edge is hidden by the grass in front of it; from the air it is a dark
 * square that follows the player about. So blades go one at a time, each at its
 * own hashed distance from the player, and height counts as distance: rising
 * takes the dense patch away first and the sparse one after it.
 *
 * The menu's Thinner grass goes the same way: `bladeThin` is the share of all
 * blades left out, and how much wider the rest are, so the ground stays covered.
 */
const TINT = {
  own: [0.72, 0.5],
  dryShare: 0.86,
  dry: [1.35, 1.12, 0.55],
  dryStrength: 0.85,
  lush: [0.86, 1, 1.06],
  parched: [1.16, 1.06, 0.76],
  /** What a blade under a closed roof of trees keeps of its light. */
  shaded: 0.5,
  /** Share of a patch's reach at which its blades start to thin out. */
  thinsFrom: 0.7,
} as const;

/** How much narrower a blade is in the deepest shade. */
export const NARROWER_IN_SHADE = 0.35;

const f = (value: number): string => value.toFixed(3);
const v3 = (rgb: readonly number[]): string => rgb.map(f).join(", ");

export const GRASS_TINT_GLSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
varying vec3 vBladeTint;
float bladeHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`,
    CUSTOM_VERTEX_UPDATE_POSITION: `positionUpdated.x *= bladeThin.y;`,
    CUSTOM_VERTEX_MAIN_END: `
vec2 bladeRoot = finalWorld[3].xz;
float bladeOwn = bladeHash(bladeRoot * 3.7);
float bladeDry = step(${f(TINT.dryShare)}, bladeHash(bladeRoot * 5.3 + 17.0));
float bladePatch = sin(bladeRoot.x * 0.093 + sin(bladeRoot.y * 0.061) * 2.3) * sin(bladeRoot.y * 0.081 + sin(bladeRoot.x * 0.057) * 2.1);
vBladeTint = vec3(${f(TINT.own[0])} + ${f(TINT.own[1])} * bladeOwn);
vBladeTint *= mix(vec3(1.0), vec3(${v3(TINT.dry)}), bladeDry * ${f(TINT.dryStrength)});
vBladeTint *= mix(vec3(${v3(TINT.lush)}), vec3(${v3(TINT.parched)}), bladePatch * 0.5 + 0.5);
vBladeTint *= mix(${f(TINT.shaded)}, 1.0, clamp((length(finalWorld[0].xyz) - ${f(1 - NARROWER_IN_SHADE)}) / ${f(NARROWER_IN_SHADE)}, 0.0, 1.0));
float bladeFar = distance(finalWorld[3].xyz, bladeEye.xyz) / bladeEye.w;
if (bladeHash(bladeRoot * 7.9 + 41.0) < smoothstep(${f(TINT.thinsFrom)}, 1.0, bladeFar) || bladeHash(bladeRoot * 2.3 + 71.0) < bladeThin.x) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `varying vec3 vBladeTint;`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `baseColor.rgb *= vBladeTint;`,
  },
};

/** `GRASS_TINT_GLSL` in WGSL, for WebGPU. Kept line for line alike. */
export const GRASS_TINT_WGSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
varying vBladeTint: vec3f;
fn bladeHash(p: vec2f) -> f32 {
  var q = fract(vec3f(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`,
    CUSTOM_VERTEX_UPDATE_POSITION: `positionUpdated.x *= uniforms.bladeThin.y;`,
    CUSTOM_VERTEX_MAIN_END: `
let bladeRoot = finalWorld[3].xz;
let bladeOwn = bladeHash(bladeRoot * 3.7);
let bladeDry = step(${f(TINT.dryShare)}, bladeHash(bladeRoot * 5.3 + 17.0));
let bladePatch = sin(bladeRoot.x * 0.093 + sin(bladeRoot.y * 0.061) * 2.3) * sin(bladeRoot.y * 0.081 + sin(bladeRoot.x * 0.057) * 2.1);
var bladeTint = vec3f(${f(TINT.own[0])} + ${f(TINT.own[1])} * bladeOwn);
bladeTint *= mix(vec3f(1.0), vec3f(${v3(TINT.dry)}), vec3f(bladeDry * ${f(TINT.dryStrength)}));
bladeTint *= mix(vec3f(${v3(TINT.lush)}), vec3f(${v3(TINT.parched)}), vec3f(bladePatch * 0.5 + 0.5));
bladeTint *= mix(${f(TINT.shaded)}, 1.0, clamp((length(finalWorld[0].xyz) - ${f(1 - NARROWER_IN_SHADE)}) / ${f(NARROWER_IN_SHADE)}, 0.0, 1.0));
vertexOutputs.vBladeTint = bladeTint;
let bladeFar = distance(finalWorld[3].xyz, uniforms.bladeEye.xyz) / uniforms.bladeEye.w;
if (bladeHash(bladeRoot * 7.9 + 41.0) < smoothstep(${f(TINT.thinsFrom)}, 1.0, bladeFar) || bladeHash(bladeRoot * 2.3 + 71.0) < uniforms.bladeThin.x) { vertexOutputs.position = vec4f(0.0, 0.0, 2.0, 1.0); }`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `varying vBladeTint: vec3f;`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `baseColor = vec4f(baseColor.rgb * fragmentInputs.vBladeTint, baseColor.a);`,
  },
};
