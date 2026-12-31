import { CLOUD_DECLARATIONS_WGSL } from "./cloudDeclarations";
import { CLOUD_DENSITY_WGSL } from "./cloudDensityWgsl";
import { CLOUD_LOOK } from "./cloudLook";

const f = (value: number): string => value.toFixed(4);

/** `cloudMarchGlsl.ts` in WGSL, for WebGPU. Kept line for line alike. */
export const CLOUD_MARCH_WGSL = `
${CLOUD_DECLARATIONS_WGSL}${CLOUD_DENSITY_WGSL}
fn phase(g: f32, mu: f32) -> f32 {
  let gg = g * g;
  return (1.0 - gg) / (12.5663706 * pow(1.0 + gg - 2.0 * g * mu, 1.5));
}

fn lightDepth(start: vec3f, startAltitude: f32) -> f32 {
  var p = start;
  var altitude = startAltitude;
  var depth = 0.0;
  var stride = ${f(CLOUD_LOOK.lightStride)};
  for (var i: i32 = 0; i < LIGHT_STEPS; i++) {
    p += uniforms.lightDir * stride;
    altitude += uniforms.lightDir.y * stride;
    depth += cloudDensity(p, altitude, i < 2) * stride;
    stride *= 2.0;
  }
  return depth * ${f(CLOUD_LOOK.extinction)};
}

fn march(ray: vec3f, uv: vec2f, far: ptr<function, f32>) -> vec4f {
  *far = ${f(CLOUD_LOOK.farthest)};
  let eye = uniforms.cameraPos;
  if (eye.y < CLOUD_BASE && ray.y < -0.02) { return vec4f(0.0); }
  let span = layerSpan(eye.y, ray.y);
  let start = span.x;
  if (start > ${f(CLOUD_LOOK.farthest)}) { return vec4f(0.0); }
  let reached = smoothstep(${f(CLOUD_LOOK.reachedFrom)}, ${f(CLOUD_LOOK.reachedBy)}, eye.y);
  let bunched = reached * exp(-start / ${f(CLOUD_LOOK.nearCloud)});
  let path = min(span.y - start, ${f(CLOUD_LOOK.longestPath)} * (1.0 + 2.0 * bunched));
  let noise = fract(52.9829189 * fract(dot(floor(uv * uniforms.frame.zw), vec2f(0.06711056, 0.00583715))));
  let offset = fract(noise + uniforms.frame.x);
  let mu = dot(ray, uniforms.lightDir);
  var through = 1.0;
  var gathered = vec3f(0.0);
  var farSum = 0.0;
  for (var i: i32 = 0; i < STEPS; i++) {
    let share = (f32(i) + offset) / f32(STEPS);
    let t = start + path * mix(share, share * share, bunched);
    let stride = path / f32(STEPS) * mix(1.0, 2.0 * share, bunched);
    let p = eye + ray * t;
    let altitude = altitudeAt(eye.y, ray.y, t);
    var density = cloudDensity(p, altitude, true);
    if (density > 0.002) {
      // Round the eye a cloud is thick and white: what it looks like from outside is too thin to be inside of.
      let near = reached * exp(-t / ${f(CLOUD_LOOK.whiteWithin)});
      density *= 1.0 + ${f(CLOUD_LOOK.thickerNear)} * near;
      var wisp = 0.5;
      if (t < ${f(CLOUD_LOOK.wispsWithin)}) {
        wisp = textureSampleLevel(detailSampler, detailSamplerSampler, vec3f(p.x + uniforms.weatherState.y, altitude - uniforms.weatherState.w, p.z + uniforms.weatherState.z) / ${f(CLOUD_LOOK.wispSize)}, 0.0).r;
        density *= mix(1.0, 0.25 + 1.5 * wisp, reached * (1.0 - t / ${f(CLOUD_LOOK.wispsWithin)}));
      }
      let depth = lightDepth(p, altitude);
      var scatter = 0.0;
      var strength = 1.0;
      for (var octave: i32 = 0; octave < 3; octave++) {
        let g = pow(0.5, f32(octave));
        scatter += strength * mix(phase(0.78 * g, mu), phase(-0.3 * g, mu), 0.35) * exp(-depth * g * 0.9);
        strength *= 0.5;
      }
      let h = clamp((altitude - CLOUD_BASE) / (CLOUD_TOP - CLOUD_BASE), 0.0, 1.0);
      var ambient = mix(uniforms.skyHorizon * 0.8, uniforms.skyZenith * 1.1, h) * ${f(CLOUD_LOOK.ambient)} * (1.0 - ${f(CLOUD_LOOK.stormAmbient)} * uniforms.cloudDark * (1.0 - exp(-depth * 0.05))) + uniforms.lightColour * ${f(CLOUD_LOOK.scatteredSun)} * mix(0.55, 1.0, h) * exp(-depth * 0.03);
      ambient = mix(ambient, vec3f(dot(ambient, vec3f(0.3, 0.55, 0.15)) * ${f(CLOUD_LOOK.whiteGlow)}), 0.85 * near);
      var glow = uniforms.lightColour * scatter * ${f(CLOUD_LOOK.sunStrength)} + ambient;
      // Its wisps are lighter and darker too, or the inside of a cloud would be one flat white.
      glow *= mix(1.0, 0.62 + 0.76 * wisp, near);
      let kept = exp(-density * ${f(CLOUD_LOOK.extinction)} * stride);
      gathered += through * glow * (1.0 - kept);
      farSum += through * t * (1.0 - kept);
      through *= kept;
      if (through < 0.02) { break; }
    }
  }
  let alpha = 1.0 - through;
  if (alpha > 0.001) { *far = farSum / alpha; }
  let haze = 1.0 - exp(-mix(start, *far, reached) / ${f(CLOUD_LOOK.hazeDistance)});
  gathered = mix(gathered, uniforms.skyHorizon * alpha, haze);
  // Their sunlit tops, seen from over them, would be burnt white: held back as an eye does.
  let over = smoothstep(CLOUD_BASE, mix(CLOUD_BASE, CLOUD_TOP, 0.35), eye.y);
  if (alpha > 0.001) { gathered = mix(gathered, (1.0 - exp(-${f(CLOUD_LOOK.topsHeld)} * gathered / alpha)) * alpha, over); }
  return vec4f(gathered, alpha) * mix(smoothstep(-0.02, 0.07, ray.y), 1.0, reached);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let ndc = input.vUV * 2.0 - 1.0;
  let ray = normalize(uniforms.camForward + ndc.x * uniforms.tanHalf.x * uniforms.camRight + ndc.y * uniforms.tanHalf.y * uniforms.camUp);
  var far = 0.0;
  let current = march(ray, input.vUV, &far);
  let then = ray + uniforms.moved / max(far, 1.0);
  let ahead = dot(then, uniforms.prevForward);
  let before = vec2f(dot(then, uniforms.prevRight), dot(then, uniforms.prevUp)) / max(ahead, 0.0001) / uniforms.tanHalf * 0.5 + 0.5;
  let seen = ahead > 0.0 && before.x >= 0.0 && before.x <= 1.0 && before.y >= 0.0 && before.y <= 1.0;
  let history = textureSampleLevel(historySampler, historySamplerSampler, before, 0.0);
  fragmentOutputs.color = mix(current, history, select(0.0, uniforms.frame.y * exp(-6.0 * length(uniforms.moved) / max(far, 1.0)), seen));
}
`;
