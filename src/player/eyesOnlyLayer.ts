/**
 * The layer for what only the player's own eyes should draw: what is in their
 * hands and on their belt, and the aiming mark on the ground.
 *
 * All of it sits in a rendering group drawn over the whole world, so through
 * any other camera it would float through walls and hills. The eyes keep the
 * default mask and draw it; the fly camera's mask drops it. A layer changes no
 * shader, so swapping cameras builds nothing.
 */
export const EYES_ONLY_LAYER = 0x00000004;

/** A camera mask that shows everything except what only the eyes draw. */
export const WITHOUT_EYES_ONLY = 0x0fffffff & ~EYES_ONLY_LAYER;
