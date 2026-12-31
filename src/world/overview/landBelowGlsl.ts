import { TERRAIN_SHADE_GLSL } from "../light/terrainShadeCode";
import { CLOUD_SHADOW_GLSL } from "../sky/shaders/cloudShadowCode";
import { FALLEN_GLSL } from "../weather/snow/deep/fallenSnowShaders";
import { bandReaderGlsl } from "../weather/snow/bandShaders";
import { ICE_COVER, SEA_ICE_GLSL } from "../weather/snow/ice/iceShaders";
import { SNOWY_RANGES } from "../weather/snow/snowCover";
import { SNOW_BANDS } from "../weather/snow/snowAndIceHour";
import { LOOK } from "./landBelowLook";

/**
 * The land as it is seen from high up, over whatever the world itself still
 * draws. Each pixel's ray is walked over the relief to the ground or the sea,
 * and lit the way the ground is: the same light, the same shadows of clouds
 * and mountains, the same snow line. It comes in exactly where the fog takes
 * the real ground away, so one turns into the other.
 *
 * Its twin is `landBelowWgsl.ts`. Change both.
 */
export const LAND_BELOW_GLSL = `
precision highp float;
varying vec3 vDirection;
uniform vec3 cameraPosition;
uniform sampler2D landColours;
uniform sampler2D landRelief;
uniform vec4 landArea;
uniform vec4 landGrain;
uniform vec4 landSeen;
uniform vec4 landVeil;
uniform vec3 veilColour;
uniform vec3 horizonColour;
uniform vec3 zenithColour;
uniform vec3 lightToward;
uniform vec3 lightColour;
uniform vec3 skyFill;
uniform vec3 groundFill;
uniform vec4 cloudShadowState;
uniform vec4 cloudShadowToward;
uniform vec4 terrainShadeInfo;
uniform vec4 snowLook;
uniform vec4 snowRanges[${SNOWY_RANGES.length}];
uniform vec4 snowDeep[${SNOW_BANDS / 4}];
uniform vec4 iceDeep[${SNOW_BANDS / 4}];
uniform vec4 seaIce;
${CLOUD_SHADOW_GLSL.CUSTOM_FRAGMENT_DEFINITIONS}
${TERRAIN_SHADE_GLSL.CUSTOM_FRAGMENT_DEFINITIONS}
${FALLEN_GLSL}
${bandReaderGlsl("riverIce", "iceDeep")}
${SEA_ICE_GLSL}
float landHeight(vec2 xz) {
  vec4 packed = textureLod(landRelief, ((xz - landArea.xy) / landGrain.y + 0.5) * landGrain.zw, 0.0);
  return (packed.b * 255.0 + packed.a * 65280.0) / 65535.0 * ${LOOK.reliefRange} + ${LOOK.reliefLowest};
}
float landNoise(vec2 p) {
  vec2 c = floor(p);
  vec2 t = p - c;
  t = t * t * (3.0 - 2.0 * t);
  vec4 h = fract(sin(vec4(dot(c, vec2(12.9898, 78.233)), dot(c + vec2(1.0, 0.0), vec2(12.9898, 78.233)), dot(c + vec2(0.0, 1.0), vec2(12.9898, 78.233)), dot(c + vec2(1.0, 1.0), vec2(12.9898, 78.233)))) * 43758.5453);
  return mix(mix(h.x, h.y, t.x), mix(h.z, h.w, t.x), t.y) - 0.5;
}
void main() {
  vec3 ray = normalize(vDirection);
  vec3 eye = cameraPosition;
  float top = landSeen.w;
  if (landSeen.x <= 0.0 || (ray.y >= 0.0 && eye.y > top)) discard;
  float toSea = ray.y < 0.0 ? (${LOOK.seaLevel} - eye.y) / ray.y : 1e9;
  float start = max(eye.y > top ? (top - eye.y) / ray.y : 0.0, landSeen.y);
  float end = min(min(toSea, ray.y > 0.0 ? (top - eye.y) / ray.y : 1e9), ${LOOK.farthestLand});
  // Past the edge of the land there is only sea: no steps are spent on it.
  vec2 rayFlat = vec2(abs(ray.x) < 1e-5 ? 1e-5 : ray.x, abs(ray.z) < 1e-5 ? 1e-5 : ray.z);
  vec2 edgeA = (landArea.xy - eye.xz) / rayFlat;
  vec2 edgeB = (landArea.xy + landArea.zw - eye.xz) / rayFlat;
  start = max(start, max(min(edgeA.x, edgeB.x), min(edgeA.y, edgeB.y)));
  end = min(end, min(max(edgeA.x, edgeB.x), max(edgeA.y, edgeB.y)));
  float hit = -1.0;
  float before = start;
  float t = start;
  // As far each time as the ground under the ray could not yet have risen to it.
  for (int i = 0; i < ${LOOK.steps}; i++) {
    if (t > end) break;
    vec3 p = eye + ray * t;
    float over = p.y - landHeight(p.xz);
    if (over < 0.0) {
      hit = t;
      break;
    }
    before = t;
    t += max(over * ${LOOK.strides}, 2.0 + t * ${LOOK.leastStride});
  }
  if (hit > 0.0) {
    for (int i = 0; i < ${LOOK.halvings}; i++) {
      float middle = (before + hit) * 0.5;
      vec3 p = eye + ray * middle;
      if (p.y < landHeight(p.xz)) hit = middle;
      else before = middle;
    }
  } else if (ray.y < 0.0) {
    hit = toSea;
  } else {
    discard;
  }
  vec3 p = eye + ray * hit;
  float along = max(abs(ray.y), 0.02);
  float level = log2(max(hit * landSeen.z / sqrt(along) / landGrain.x, 1.0));
  vec2 inside = (p.xz - landArea.xy) / landArea.zw;
  vec4 ground = textureLod(landColours, inside, level);
  vec2 off = abs(inside - 0.5);
  if (max(off.x, off.y) > 0.5) ground = vec4(${LOOK.sea}, 0.0);
  float dry = smoothstep(${LOOK.shallows}, 0.95, ground.a);
  vec2 slope = (textureLod(landRelief, ((p.xz - landArea.xy) / landGrain.y + 0.5) * landGrain.zw, 0.0).rg - 0.5) * 2.0 * ${LOOK.reliefSteepest};
  vec3 normal = normalize(vec3(-slope.x * dry, 1.0, -slope.y * dry));
  float fine = exp(-hit * landSeen.z * 0.35);
  float swell = landNoise(p.xz * 0.0021) + 0.5 * landNoise(p.xz * 0.011);
  vec3 albedo = ground.rgb * (1.0 + dry * fine * (0.3 * landNoise(p.xz * 0.045) + 0.26 * landNoise(p.xz * 0.19)));
  albedo = mix(mix(albedo, vec3(${LOOK.sea}) * (1.0 + 0.22 * swell), ${LOOK.waterHides} * clamp(1.0 - ground.a / ${LOOK.shallows}, 0.0, 1.0) + 0.1), albedo, dry);
  float deep = max(snowDeepAt(p.y), snowCapAt(p));
  float snowHere = dry * smoothstep(0.004, ${LOOK.coversGround}, deep) * (1.0 - 0.5 * (1.0 - clamp((normal.y - 0.5) / 0.35, 0.0, 1.0)));
  albedo = mix(albedo, vec3(${LOOK.snow}), snowHere);
  // The picture keeps how deep the water is, so the ice is found as the sea finds its own.
  float waterDeep = -${LOOK.hidesIn} * log(clamp(ground.a / ${LOOK.shallows}, 0.0001, 1.0));
  float iceThick = mix(seaIceAt(waterDeep), riverIceAt(p.y), step(${LOOK.riversFrom}, p.y));
  float frozen = (1.0 - dry) * ${ICE_COVER("iceThick")};
  float iceSnow = smoothstep(0.004, ${LOOK.coversGround}, snowDeepAt(p.y)) * smoothstep(0.04, 0.07, iceThick);
  albedo = mix(albedo, mix(vec3(${LOOK.ice}), vec3(${LOOK.snow}), iceSnow), frozen);
  vec2 window = abs((p.xz - terrainShadeInfo.xy) / (terrainShadeInfo.z * ${LOOK.shadeCell}) - 0.5);
  float direct = cloudShadowAt(p) * (max(window.x, window.y) < 0.5 ? terrainShadeAt(p) : 1.0);
  vec3 lit = albedo * (lightColour * direct * max(dot(normal, lightToward), 0.0) + mix(groundFill, skyFill, normal.y * 0.5 + 0.5));
  vec3 mirrored = vec3(ray.x, -ray.y, ray.z);
  float mirror = (0.02 + 0.98 * pow(1.0 - along, 5.0)) * (1.0 - dry) * (1.0 - frozen);
  lit = mix(lit, mix(horizonColour, zenithColour, 1.0 - exp(-mirrored.y * 3.5)), mirror * 0.7);
  lit += lightColour * direct * (1.0 - dry) * (1.0 - frozen) * pow(max(dot(mirrored, lightToward), 0.0), ${LOOK.glint}) * 0.9;
  float murk = max(min(eye.y, landVeil.x) - p.y, 0.0) / along * landVeil.y;
  lit = mix(veilColour, lit, exp(-murk));
  lit = mix(horizonColour, lit, exp(-hit / ${LOOK.haze}));
  float past = clamp((hit - landSeen.y) / landVeil.z, 0.0, 1.0);
  gl_FragColor = vec4(lit, landSeen.x * (1.0 - (1.0 - past) * (1.0 - past)));
}
`;
