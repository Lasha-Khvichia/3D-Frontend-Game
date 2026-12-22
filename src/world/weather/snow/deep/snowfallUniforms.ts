import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { SNOWY_RANGES } from "../snowCover";
import { SNOW_BANDS } from "../snowDepth";
import { snowField } from "../snowField";

type Uniform = { name: string; size: number; type: string; arraySize?: number };

const DEEP_VECTORS = SNOW_BANDS / 4;

/** What `fallenSnowShaders.ts` reads: how deep the winter has laid the snow, and what the pressed snow is counted from. */
export function snowfallUniforms(): { ubo: Uniform[]; declared: string } {
  return {
    ubo: [
      { name: "snowLook", size: 4, type: "vec4" },
      { name: "snowClock", size: 4, type: "vec4" },
      { name: "snowMiddle", size: 4, type: "vec4" },
      { name: "snowRanges", size: 4, type: "vec4", arraySize: SNOWY_RANGES.length },
      { name: "snowDeep", size: 4, type: "vec4", arraySize: DEEP_VECTORS },
    ],
    declared:
      "uniform vec4 snowLook;\nuniform vec4 snowClock;\nuniform vec4 snowMiddle;\n" +
      `uniform vec4 snowRanges[${SNOWY_RANGES.length}];\nuniform vec4 snowDeep[${DEEP_VECTORS}];`,
  };
}

export function bindSnowfall(uniforms: UniformBuffer): void {
  const { cap, filled, settled, middle } = snowField;
  uniforms.updateFloat4("snowLook", cap.line, cap.edge, cap.depth, 0);
  uniforms.updateFloat4("snowClock", filled, settled, 0, 0);
  uniforms.updateFloat4("snowMiddle", middle.x, middle.z, 0, 0);
  uniforms.updateArray("snowRanges", snowField.ranges);
  uniforms.updateArray("snowDeep", snowField.deep);
}
