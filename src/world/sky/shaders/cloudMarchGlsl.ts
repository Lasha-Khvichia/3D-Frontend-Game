import { CLOUD_DECLARATIONS_GLSL } from "./cloudDeclarations";
import { CLOUD_DENSITY_GLSL } from "./cloudDensityGlsl";
import { CLOUD_LOOK } from "./cloudLook";

const f = (value: number): string => value.toFixed(4);

/**
 * The cloud march, in GLSL: one ray per pixel of a reduced-size target, through
 * the cloud shell, gathering the light scattered toward the eye. Its twin is
 * `cloudMarchWgsl.ts`; the two must stay line for line alike.
 *
 * Lighting is Frostbite's energy-conserving integration (Hillaire 2016): each
 * step adds what it scatters, dimmed by what lies in front of it. Sunlight
 * reaching a point is found by a short second march toward the light. Three
 * octaves of ever-weaker absorption stand in for light bouncing many times
 * inside a cloud, which is why thick clouds glow grey rather than go black; a
 * forward-leaning phase gives the silver lining when you look toward the sun.
 *
 * Each frame starts every ray at a different jittered offset and blends into
 * the last frame, found where the eye's own move puts it, so a few dozen steps
 * a frame add up to a smooth result over several.
 *
 * The eye may be under the layer, in it or over it (`layerSpan`). Under
 * `reachedFrom` nothing differs from a sky that is only ever looked up at.
 */
export const CLOUD_MARCH_GLSL = `
${CLOUD_DECLARATIONS_GLSL}${CLOUD_DENSITY_GLSL}
float phase(float g, float mu) {
  float gg = g * g;
  return (1.0 - gg) / (12.5663706 * pow(1.0 + gg - 2.0 * g * mu, 1.5));
}

float lightDepth(vec3 p, float altitude) {
  float depth = 0.0;
  float stride = ${f(CLOUD_LOOK.lightStride)};
  for (int i = 0; i < LIGHT_STEPS; i++) {
    p += lightDir * stride;
    altitude += lightDir.y * stride;
    depth += cloudDensity(p, altitude, i < 2) * stride;
    stride *= 2.0;
  }
  return depth * ${f(CLOUD_LOOK.extinction)};
}

// The cloud along one ray, and in "far" how far off the most of it is.
vec4 march(vec3 ray, out float far) {
  far = ${f(CLOUD_LOOK.farthest)};
  if (cameraPos.y < CLOUD_BASE && ray.y < -0.02) return vec4(0.0);
  vec2 span = layerSpan(cameraPos.y, ray.y);
  float start = span.x;
  if (start > ${f(CLOUD_LOOK.farthest)}) return vec4(0.0);
  float reached = smoothstep(${f(CLOUD_LOOK.reachedFrom)}, ${f(CLOUD_LOOK.reachedBy)}, cameraPos.y);
  // 0 for even steps; toward 1 the steps grow with distance, short ones at the eye.
  float bunched = reached * exp(-start / ${f(CLOUD_LOOK.nearCloud)});
  float path = min(span.y - start, ${f(CLOUD_LOOK.longestPath)} * (1.0 + 2.0 * bunched));
  float noise = fract(52.9829189 * fract(dot(floor(vUV * frame.zw), vec2(0.06711056, 0.00583715))));
  float offset = fract(noise + frame.x);
  float mu = dot(ray, lightDir);
  float through = 1.0;
  vec3 gathered = vec3(0.0);
  float farSum = 0.0;
  for (int i = 0; i < STEPS; i++) {
    float share = (float(i) + offset) / float(STEPS);
    float t = start + path * mix(share, share * share, bunched);
    float stride = path / float(STEPS) * mix(1.0, 2.0 * share, bunched);
    vec3 p = cameraPos + ray * t;
    float altitude = altitudeAt(cameraPos.y, ray.y, t);
    float density = cloudDensity(p, altitude, true);
    if (density > 0.002) {
      // Round the eye a cloud is thick and white: what it looks like from outside is too thin to be inside of.
      float near = reached * exp(-t / ${f(CLOUD_LOOK.whiteWithin)});
      density *= 1.0 + ${f(CLOUD_LOOK.thickerNear)} * near;
      float wisp = 0.5;
      if (t < ${f(CLOUD_LOOK.wispsWithin)}) {
        wisp = textureLod(detailSampler, vec3(p.x + weatherState.y, altitude - weatherState.w, p.z + weatherState.z) / ${f(CLOUD_LOOK.wispSize)}, 0.0).r;
        density *= mix(1.0, 0.25 + 1.5 * wisp, reached * (1.0 - t / ${f(CLOUD_LOOK.wispsWithin)}));
      }
      float depth = lightDepth(p, altitude);
      float scatter = 0.0;
      float strength = 1.0;
      for (int octave = 0; octave < 3; octave++) {
        float g = pow(0.5, float(octave));
        scatter += strength * mix(phase(0.78 * g, mu), phase(-0.3 * g, mu), 0.35) * exp(-depth * g * 0.9);
        strength *= 0.5;
      }
      float h = clamp((altitude - CLOUD_BASE) / (CLOUD_TOP - CLOUD_BASE), 0.0, 1.0);
      vec3 ambient = mix(skyHorizon * 0.8, skyZenith * 1.1, h) * ${f(CLOUD_LOOK.ambient)} * (1.0 - ${f(CLOUD_LOOK.stormAmbient)} * cloudDark * (1.0 - exp(-depth * 0.05))) + lightColour * ${f(CLOUD_LOOK.scatteredSun)} * mix(0.55, 1.0, h) * exp(-depth * 0.03);
      ambient = mix(ambient, vec3(dot(ambient, vec3(0.3, 0.55, 0.15)) * ${f(CLOUD_LOOK.whiteGlow)}), 0.85 * near);
      vec3 glow = lightColour * scatter * ${f(CLOUD_LOOK.sunStrength)} + ambient;
      // Its wisps are lighter and darker too, or the inside of a cloud would be one flat white.
      glow *= mix(1.0, 0.62 + 0.76 * wisp, near);
      float kept = exp(-density * ${f(CLOUD_LOOK.extinction)} * stride);
      gathered += through * glow * (1.0 - kept);
      farSum += through * t * (1.0 - kept);
      through *= kept;
      if (through < 0.02) break;
    }
  }
  float alpha = 1.0 - through;
  if (alpha > 0.001) far = farSum / alpha;
  float haze = 1.0 - exp(-mix(start, far, reached) / ${f(CLOUD_LOOK.hazeDistance)});
  gathered = mix(gathered, skyHorizon * alpha, haze);
  // Their sunlit tops, seen from over them, would be burnt white: held back as an eye does.
  float over = smoothstep(CLOUD_BASE, mix(CLOUD_BASE, CLOUD_TOP, 0.35), cameraPos.y);
  if (alpha > 0.001) gathered = mix(gathered, (1.0 - exp(-${f(CLOUD_LOOK.topsHeld)} * gathered / alpha)) * alpha, over);
  return vec4(gathered, alpha) * mix(smoothstep(-0.02, 0.07, ray.y), 1.0, reached);
}

void main() {
  vec2 ndc = vUV * 2.0 - 1.0;
  vec3 ray = normalize(camForward + ndc.x * tanHalf.x * camRight + ndc.y * tanHalf.y * camUp);
  float far;
  vec4 current = march(ray, far);
  // Where this cloud stood in the last frame's view: the eye may have turned, and moved.
  vec3 then = ray + moved / max(far, 1.0);
  float ahead = dot(then, prevForward);
  vec2 before = vec2(dot(then, prevRight), dot(then, prevUp)) / max(ahead, 0.0001) / tanHalf * 0.5 + 0.5;
  bool seen = ahead > 0.0 && before.x >= 0.0 && before.x <= 1.0 && before.y >= 0.0 && before.y <= 1.0;
  vec4 history = texture2D(historySampler, before);
  gl_FragColor = mix(current, history, seen ? frame.y * exp(-6.0 * length(moved) / max(far, 1.0)) : 0.0);
}
`;
