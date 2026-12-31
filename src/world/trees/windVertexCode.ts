/** Metres up a tree from which it leans no further for being taller. */
const STIFF = "6.0";

/**
 * The wind, as it runs on the GPU.
 *
 * Injected into the standard material's vertex shader at the point where the
 * vertex has just been put into world space. Three motions are added together,
 * which is how vegetation wind is done everywhere:
 *
 * - **Trunk bend**, slow and rising with the square of height, so the whole
 *   tree leans and the base stays planted.
 * - **Branch sway**, medium, rising with distance out from the trunk, so limb
 *   ends move more than the wood near the middle.
 * - **Leaf flutter**, fast and small, and only turned up on the leaf material.
 *
 * Everything comes from the vertex's own world position and `finalWorld`, whose
 * translation is the foot of this tree: **every instance must be a whole
 * tree**. No per-vertex data and no extra buffers. Above `STIFF` metres a tree
 * leans evenly instead of curling over.
 *
 * The phase comes from where the tree stands, so no two trees move together.
 */
export const WIND_VERTEX_GLSL = `
#ifdef TREEWIND
{
    vec3 foot = finalWorld[3].xyz;
    vec3 fromTrunk = worldPos.xyz - foot;
    float up = max(fromTrunk.y, 0.0);
    float spread = length(fromTrunk.xz);
    float phase = dot(foot.xz, vec2(0.37, 0.71));

    float gust = 0.72 + 0.28 * sin(windTime * 0.21 + phase * 0.5);
    float lean = sin(windTime * 0.9 + phase);
    float swing = sin(windTime * 2.3 + phase + spread * 0.7);
    float shiver = sin(windTime * 8.1 + phase + up * 2.3 + spread * 4.1);
    float shiverSide = cos(windTime * 6.7 + phase + spread * 3.3);

    vec2 alongWind = windDirection * gust;
    float curve = up * min(up, ${STIFF});
    float bend = curve * windBend * lean;
    float sway = spread * windSway * swing;

    worldPos.xz += alongWind * (bend + sway);
    worldPos.xz += vec2(shiver, shiverSide) * windFlutter;
    // Wood does not stretch: leaning a branch over shortens its reach a little.
    worldPos.y -= abs(bend) * 0.35;
}
#endif
`;

/** `WIND_VERTEX_GLSL` in WGSL, for WebGPU. Kept line for line alike. */
export const WIND_VERTEX_WGSL = `
#ifdef TREEWIND
{
    let foot = finalWorld[3].xyz;
    let fromTrunk = worldPos.xyz - foot;
    let up = max(fromTrunk.y, 0.0);
    let spread = length(fromTrunk.xz);
    let phase = dot(foot.xz, vec2f(0.37, 0.71));

    let gust = 0.72 + 0.28 * sin(uniforms.windTime * 0.21 + phase * 0.5);
    let lean = sin(uniforms.windTime * 0.9 + phase);
    let swing = sin(uniforms.windTime * 2.3 + phase + spread * 0.7);
    let shiver = sin(uniforms.windTime * 8.1 + phase + up * 2.3 + spread * 4.1);
    let shiverSide = cos(uniforms.windTime * 6.7 + phase + spread * 3.3);

    let alongWind = uniforms.windDirection * gust;
    let curve = up * min(up, ${STIFF});
    let bend = curve * uniforms.windBend * lean;
    let sway = spread * uniforms.windSway * swing;
    let blown = alongWind * (bend + sway) + vec2f(shiver, shiverSide) * uniforms.windFlutter;

    // Wood does not stretch: leaning a branch over shortens its reach a little.
    worldPos += vec4f(blown.x, -abs(bend) * 0.35, blown.y, 0.0);
}
#endif
`;
