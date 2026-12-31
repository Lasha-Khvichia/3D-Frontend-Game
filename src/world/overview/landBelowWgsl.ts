import { TERRAIN_SHADE_WGSL } from "../light/terrainShadeCode";
import { CLOUD_SHADOW_WGSL } from "../sky/shaders/cloudShadowCode";
import { FALLEN_WGSL } from "../weather/snow/deep/fallenSnowShaders";
import { bandReaderWgsl } from "../weather/snow/bandShaders";
import { ICE_COVER, SEA_ICE_WGSL } from "../weather/snow/ice/iceShaders";
import { SNOWY_RANGES } from "../weather/snow/snowCover";
import { SNOW_BANDS } from "../weather/snow/snowAndIceHour";
import { LOOK } from "./landBelowLook";

/** `landBelowGlsl.ts` in WGSL, for WebGPU. Kept line for line alike. */
export const LAND_BELOW_WGSL = `
varying vDirection: vec3f;
uniform cameraPosition: vec3f;
var landColoursSampler: sampler;
var landColours: texture_2d<f32>;
var landReliefSampler: sampler;
var landRelief: texture_2d<f32>;
uniform landArea: vec4f;
uniform landGrain: vec4f;
uniform landSeen: vec4f;
uniform landVeil: vec4f;
uniform veilColour: vec3f;
uniform horizonColour: vec3f;
uniform zenithColour: vec3f;
uniform lightToward: vec3f;
uniform lightColour: vec3f;
uniform skyFill: vec3f;
uniform groundFill: vec3f;
uniform cloudShadowState: vec4f;
uniform cloudShadowToward: vec4f;
uniform terrainShadeInfo: vec4f;
uniform snowLook: vec4f;
uniform snowRanges: array<vec4f, ${SNOWY_RANGES.length}>;
uniform snowDeep: array<vec4f, ${SNOW_BANDS / 4}>;
uniform iceDeep: array<vec4f, ${SNOW_BANDS / 4}>;
uniform seaIce: vec4f;
${CLOUD_SHADOW_WGSL.CUSTOM_FRAGMENT_DEFINITIONS}
${TERRAIN_SHADE_WGSL.CUSTOM_FRAGMENT_DEFINITIONS}
${FALLEN_WGSL}
${bandReaderWgsl("riverIce", "iceDeep")}
${SEA_ICE_WGSL}
fn landHeight(xz: vec2f) -> f32 {
  let packed = textureSampleLevel(landRelief, landReliefSampler, ((xz - uniforms.landArea.xy) / uniforms.landGrain.y + 0.5) * uniforms.landGrain.zw, 0.0);
  return (packed.b * 255.0 + packed.a * 65280.0) / 65535.0 * ${LOOK.reliefRange} + ${LOOK.reliefLowest};
}
fn landNoise(p: vec2f) -> f32 {
  let c = floor(p);
  var t = p - c;
  t = t * t * (3.0 - 2.0 * t);
  let h = fract(sin(vec4f(dot(c, vec2f(12.9898, 78.233)), dot(c + vec2f(1.0, 0.0), vec2f(12.9898, 78.233)), dot(c + vec2f(0.0, 1.0), vec2f(12.9898, 78.233)), dot(c + vec2f(1.0, 1.0), vec2f(12.9898, 78.233)))) * 43758.5453);
  return mix(mix(h.x, h.y, t.x), mix(h.z, h.w, t.x), t.y) - 0.5;
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let ray = normalize(input.vDirection);
  let eye = uniforms.cameraPosition;
  let top = uniforms.landSeen.w;
  if (uniforms.landSeen.x <= 0.0 || (ray.y >= 0.0 && eye.y > top)) { discard; }
  let toSea = select(1e9, (${LOOK.seaLevel} - eye.y) / ray.y, ray.y < 0.0);
  var start = max(select(0.0, (top - eye.y) / ray.y, eye.y > top), uniforms.landSeen.y);
  var end = min(min(toSea, select(1e9, (top - eye.y) / ray.y, ray.y > 0.0)), ${LOOK.farthestLand});
  // Past the edge of the land there is only sea: no steps are spent on it.
  let rayFlat = select(ray.xz, vec2f(1e-5), abs(ray.xz) < vec2f(1e-5));
  let edgeA = (uniforms.landArea.xy - eye.xz) / rayFlat;
  let edgeB = (uniforms.landArea.xy + uniforms.landArea.zw - eye.xz) / rayFlat;
  start = max(start, max(min(edgeA.x, edgeB.x), min(edgeA.y, edgeB.y)));
  end = min(end, min(max(edgeA.x, edgeB.x), max(edgeA.y, edgeB.y)));
  var hit = -1.0;
  var before = start;
  var t = start;
  // As far each time as the ground under the ray could not yet have risen to it.
  for (var i: i32 = 0; i < ${LOOK.steps}; i++) {
    if (t > end) { break; }
    let p = eye + ray * t;
    let over = p.y - landHeight(p.xz);
    if (over < 0.0) {
      hit = t;
      break;
    }
    before = t;
    t += max(over * ${LOOK.strides}, 2.0 + t * ${LOOK.leastStride});
  }
  if (hit > 0.0) {
    for (var i: i32 = 0; i < ${LOOK.halvings}; i++) {
      let middle = (before + hit) * 0.5;
      let p = eye + ray * middle;
      if (p.y < landHeight(p.xz)) { hit = middle; }
      else { before = middle; }
    }
  } else if (ray.y < 0.0) {
    hit = toSea;
  } else {
    discard;
  }
  let p = eye + ray * hit;
  let along = max(abs(ray.y), 0.02);
  let level = log2(max(hit * uniforms.landSeen.z / sqrt(along) / uniforms.landGrain.x, 1.0));
  let inside = (p.xz - uniforms.landArea.xy) / uniforms.landArea.zw;
  var ground = textureSampleLevel(landColours, landColoursSampler, inside, level);
  let off = abs(inside - 0.5);
  if (max(off.x, off.y) > 0.5) { ground = vec4f(${LOOK.sea}, 0.0); }
  let dry = smoothstep(${LOOK.shallows}, 0.95, ground.a);
  let slope = (textureSampleLevel(landRelief, landReliefSampler, ((p.xz - uniforms.landArea.xy) / uniforms.landGrain.y + 0.5) * uniforms.landGrain.zw, 0.0).rg - 0.5) * 2.0 * ${LOOK.reliefSteepest};
  let normal = normalize(vec3f(-slope.x * dry, 1.0, -slope.y * dry));
  let fine = exp(-hit * uniforms.landSeen.z * 0.35);
  let swell = landNoise(p.xz * 0.0021) + 0.5 * landNoise(p.xz * 0.011);
  var albedo = ground.rgb * (1.0 + dry * fine * (0.3 * landNoise(p.xz * 0.045) + 0.26 * landNoise(p.xz * 0.19)));
  albedo = mix(mix(albedo, vec3f(${LOOK.sea}) * (1.0 + 0.22 * swell), ${LOOK.waterHides} * clamp(1.0 - ground.a / ${LOOK.shallows}, 0.0, 1.0) + 0.1), albedo, dry);
  let deep = max(snowDeepAt(p.y), snowCapAt(p));
  let snowHere = dry * smoothstep(0.004, ${LOOK.coversGround}, deep) * (1.0 - 0.5 * (1.0 - clamp((normal.y - 0.5) / 0.35, 0.0, 1.0)));
  albedo = mix(albedo, vec3f(${LOOK.snow}), snowHere);
  // The picture keeps how deep the water is, so the ice is found as the sea finds its own.
  let waterDeep = -${LOOK.hidesIn} * log(clamp(ground.a / ${LOOK.shallows}, 0.0001, 1.0));
  let iceThick = mix(seaIceAt(waterDeep), riverIceAt(p.y), step(${LOOK.riversFrom}, p.y));
  let frozen = (1.0 - dry) * ${ICE_COVER("iceThick")};
  let iceSnow = smoothstep(0.004, ${LOOK.coversGround}, snowDeepAt(p.y)) * smoothstep(0.04, 0.07, iceThick);
  albedo = mix(albedo, mix(vec3f(${LOOK.ice}), vec3f(${LOOK.snow}), iceSnow), frozen);
  let window = abs((p.xz - uniforms.terrainShadeInfo.xy) / (uniforms.terrainShadeInfo.z * ${LOOK.shadeCell}) - 0.5);
  let direct = cloudShadowAt(p) * select(1.0, terrainShadeAt(p), max(window.x, window.y) < 0.5);
  var lit = albedo * (uniforms.lightColour * direct * max(dot(normal, uniforms.lightToward), 0.0) + mix(uniforms.groundFill, uniforms.skyFill, normal.y * 0.5 + 0.5));
  let mirrored = vec3f(ray.x, -ray.y, ray.z);
  let mirror = (0.02 + 0.98 * pow(1.0 - along, 5.0)) * (1.0 - dry) * (1.0 - frozen);
  lit = mix(lit, mix(uniforms.horizonColour, uniforms.zenithColour, 1.0 - exp(-mirrored.y * 3.5)), mirror * 0.7);
  lit += uniforms.lightColour * direct * (1.0 - dry) * (1.0 - frozen) * pow(max(dot(mirrored, uniforms.lightToward), 0.0), ${LOOK.glint}) * 0.9;
  let murk = max(min(eye.y, uniforms.landVeil.x) - p.y, 0.0) / along * uniforms.landVeil.y;
  lit = mix(uniforms.veilColour, lit, exp(-murk));
  lit = mix(uniforms.horizonColour, lit, exp(-hit / ${LOOK.haze}));
  let past = clamp((hit - uniforms.landSeen.y) / uniforms.landVeil.z, 0.0, 1.0);
  fragmentOutputs.color = vec4f(lit, uniforms.landSeen.x * (1.0 - (1.0 - past) * (1.0 - past)));
}
`;
