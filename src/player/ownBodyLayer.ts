/**
 * The layer of the player's own body, which their own eyes never draw.
 *
 * The eyes are drawn between the last two steps, so they glide; the body
 * stands where the newest step put it. At speed the eyes fall up to a whole
 * step behind: running at the top travel speed is 1.07 m a step, so the eyes
 * left the body and watched it run on ahead. From inside, the body shows
 * nothing anyway (its faces point outward), so the eyes leave it out.
 *
 * The fly camera and the mini-map still draw it. It still casts its shadow:
 * a shadow map draws its own list of casters and ignores layers.
 */
export const OWN_BODY_LAYER = 0x00000008;

/** The eyes' mask: everything except the body they look out of. */
export const WITHOUT_OWN_BODY = 0x0fffffff & ~OWN_BODY_LAYER;
