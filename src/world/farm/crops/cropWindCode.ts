/**
 * The wind in a crop, on the GPU. `cropWind` holds the wind along x and z, in
 * metres a head-high stem leans by, and the seconds blown so far.
 *
 * A stem leans with the square of its height above its own soil
 * (`finalWorld[3]` is the foot of a thin instance), so roots stay put. Gusts
 * cross the field as long waves in the wind's own direction, taken from where
 * each stem stands, which is what makes grain look like water; a short quick
 * shiver on top keeps neighbours from moving as one.
 */
export const CROP_WIND_GLSL = {
  CUSTOM_VERTEX_UPDATE_WORLDPOS: `
float cropUp = max(worldPos.y - finalWorld[3].y, 0.0);
float cropBlown = length(cropWind.xy);
vec2 cropToward = cropWind.xy / max(cropBlown, 0.0001);
float cropAlong = dot(worldPos.xz, cropToward);
float cropAcross = dot(worldPos.xz, vec2(-cropToward.y, cropToward.x));
float cropGust = 0.45 + 0.4 * sin(cropAlong * 0.55 - cropWind.z * 1.7 + sin(cropAcross * 0.23) * 1.6);
float cropShiver = 0.16 * sin(cropWind.z * 5.3 + worldPos.x * 7.1 + worldPos.z * 9.7);
float cropLean = cropUp * cropUp * cropBlown * (cropGust + cropShiver);
worldPos.xz += cropToward * cropLean;
worldPos.y -= cropLean * cropLean * 0.4;
`,
};

/** `CROP_WIND_GLSL` in WGSL, for WebGPU. Kept line for line alike. */
export const CROP_WIND_WGSL = {
  CUSTOM_VERTEX_UPDATE_WORLDPOS: `
let cropUp = max(worldPos.y - finalWorld[3].y, 0.0);
let cropBlown = length(uniforms.cropWind.xy);
let cropToward = uniforms.cropWind.xy / max(cropBlown, 0.0001);
let cropAlong = dot(worldPos.xz, cropToward);
let cropAcross = dot(worldPos.xz, vec2f(-cropToward.y, cropToward.x));
let cropGust = 0.45 + 0.4 * sin(cropAlong * 0.55 - uniforms.cropWind.z * 1.7 + sin(cropAcross * 0.23) * 1.6);
let cropShiver = 0.16 * sin(uniforms.cropWind.z * 5.3 + worldPos.x * 7.1 + worldPos.z * 9.7);
let cropLean = cropUp * cropUp * cropBlown * (cropGust + cropShiver);
worldPos = vec4f(worldPos.x + cropToward.x * cropLean, worldPos.y - cropLean * cropLean * 0.4, worldPos.z + cropToward.y * cropLean, worldPos.w);
`,
};
