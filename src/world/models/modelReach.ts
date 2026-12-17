import type { ModelQuality } from "../../settings/gameSettings";

/**
 * How much of its High range each detail level keeps at a lower setting.
 *
 * A model's switch distances are set on High, where a simpler level takes
 * over once its outline is within about a pixel of the finer one. Shortening
 * them lets that grow to about two pixels on Medium and three on Low, and the
 * simplest level stops being drawn sooner.
 */
export const MODEL_REACH: Record<ModelQuality, number> = { low: 0.35, medium: 0.6, high: 1 };
