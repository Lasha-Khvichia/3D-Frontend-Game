import { COVERS_GROUND, SNOW_WHITE } from "./snowCover";
import { FALLEN_GLSL, PRESS_GLSL } from "./deep/fallenSnowShaders";
import { EDGE_AT, MOST_HELD, RAISED_BY, RAISED_FROM } from "./deep/snowSizes";

const f = (value: number): string => value.toFixed(3);
/** How white lying snow is. */
const SNOW_COLOUR = `vec3(${SNOW_WHITE})`;

/**
 * Snow lying on the ground and on everything that faces the sky, in GLSL.
 * Its twin is `snowGroundWgsl.ts`.
 *
 * How deep it lies comes from the weather of the whole snow year, worked out
 * at sixteen heights (`snowDepth.ts`) and read between them here — so the
 * line creeps down the slopes through winter and lifts in spring with no
 * patch of ground being rebuilt. Snow thins on a steep face but never leaves
 * it: from the valley a mountain is almost all steep face.
 *
 * The ground itself (`SNOWRAISED`) is also lifted by the snow on it, from
 * `RAISED_FROM` metres out: nearer than that the snow is a sheet of its own
 * (`StandingSnow`), and the ground stays where the feet are.
 *
 * Where the wet ground's plugin is also attached (`WETSURFACE`), snow takes
 * over from it, and on the ground (`WETGROUND`) it uses that plugin's roof
 * test, so a floor under a roof stays bare.
 */
export const SNOW_GROUND_GLSL = {
  vertex: {
    CUSTOM_VERTEX_DEFINITIONS: `
#if defined(SNOWRAISED) && defined(VERTEXCOLOR)
${FALLEN_GLSL}
varying float vSnowRaised;
#endif
`,
    CUSTOM_VERTEX_UPDATE_WORLDPOS: `
#if defined(SNOWRAISED) && defined(VERTEXCOLOR)
float snowAway = distance(worldPos.xz, snowMiddle.xy);
// A little lower while the sheet still lies over it, or the two would fight for every pixel.
float snowTuck = 0.05 * (1.0 - smoothstep(${f(EDGE_AT - 2)}, ${f(EDGE_AT + 2)}, snowAway));
vSnowRaised = max(snowFallenAt(worldPos.xyz) * color.a * ${f(MOST_HELD)} - snowTuck, 0.0) * smoothstep(${f(RAISED_FROM)}, ${f(RAISED_BY)}, snowAway);
worldPos.y += vSnowRaised;
#endif
`,
  },
  fragment: {
    CUSTOM_FRAGMENT_DEFINITIONS: `
${FALLEN_GLSL}
${PRESS_GLSL}
#if defined(SNOWRAISED) && defined(VERTEXCOLOR)
varying float vSnowRaised;
#endif
float snowJitter(vec2 p) {
  return fract(sin(dot(floor(p * 0.35), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
}
/** What has been pressed out of the snow here and piled on it: known only round the player. */
vec2 snowTakenAt(vec2 xz) {
  return distance(xz, snowMiddle.xy) < 23.5 ? snowPressAt(xz) : vec2(0.0);
}
`,
    CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
{
  float snowTop = vPositionW.y + snowJitter(vPositionW.xz) * 8.0;
  float lowland = snowDeepAt(snowTop);
#ifdef WETGROUND
  // Drifts: the westerly piles snow in ridges across its path and scours it
  // thin between them, which shows in thin snow as patches and bare ground.
  lowland *= 0.4 + 1.2 * wetNoise(vec2(vPositionW.x * 0.18, vPositionW.z * 0.05));
#endif
  float deep = max(lowland, snowCapAt(vec3(vPositionW.x, snowTop, vPositionW.z)));
  vec2 taken = snowTakenAt(vPositionW.xz);
  if (deep + taken.y > 0.002) {
    // Whichever side is drawn, the side that faces the sky: a roof's ceiling and
    // a leaf's underside carry the same normal as their tops.
    float snowUp = (gl_FrontFacing ? 1.0 : -1.0) * normalize(vNormalW).y;
#ifdef WETGROUND
    // The ground keeps half its snow on a steep face: from the valley a mountain is all steep face.
    float snowSlope = 1.0 - 0.5 * (1.0 - clamp((snowUp - 0.5) / 0.35, 0.0, 1.0));
#else
#ifdef SNOWFOLIAGE
    // Leaves and needles hang every way: the canopy holds a dusting on any side not turned to the ground.
    float snowSlope = 0.45 * smoothstep(-0.4, 0.2, snowUp);
#else
    // Everything else holds it only where it looks at the sky: roofs and sills, never walls.
    float snowSlope = smoothstep(0.35, 0.8, snowUp);
#endif
#endif
#ifdef WETGROUND
    // Bare under a roof: the same roofs the rain is kept off by. Snow standing
    // against the wall further off is not under it, however near the eaves.
    float snowOut = 1.0 - wetUnderRoof(vPositionW.xz);
#if defined(SNOWRAISED) && defined(VERTEXCOLOR)
    snowOut = max(snowOut, smoothstep(0.05, 0.25, vSnowRaised));
#endif
    deep = max(deep * snowOut - taken.x, 0.0) + taken.y;
    float snowHere = smoothstep(0.004, ${f(COVERS_GROUND)}, deep) * snowSlope;
    float trodden = 0.0;
#else
    float snowHere = smoothstep(0.004, ${f(COVERS_GROUND)}, deep) * snowSlope;
    // A bridge or a flat stone shows the print a boot left on it.
    float trodden = smoothstep(0.01, 0.04, taken.x) * step(0.05, snowHere);
    snowHere *= 1.0 - 0.1 * trodden;
#endif
    baseColor.rgb = mix(baseColor.rgb, ${SNOW_COLOUR} * (1.0 - ${f(0.3)} * trodden), snowHere);
    // A house or a stone keeps its colour in diffuseColor, which is multiplied
    // in after this: whiten it too, or the roof turns white and then brown again.
    diffuseColor = mix(diffuseColor, vec3(1.0), snowHere);
#ifdef GROUNDRELIEF
    // The ground's bumps (\`groundDetailGlsl.ts\`) show through a dusting and
    // are buried by twenty centimetres: deep snow lies smooth over the stones.
    normalW = normalize(mix(normalW, normalize(vNormalW), snowHere * smoothstep(0.02, 0.2, deep)));
#endif
#ifdef WETSURFACE
    // Snow is not wet ground: it takes over from the rain that fell before it.
    wetAmount *= 1.0 - snowHere;
    wetPuddle *= 1.0 - snowHere;
#endif
  }
}
`,
  },
};
