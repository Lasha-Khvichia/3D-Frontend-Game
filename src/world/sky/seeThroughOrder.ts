/**
 * The order what is see-through between the eye and the sky is drawn in, as
 * Babylon's `alphaIndex`: the sun and moon -2, their glare -1, rivers 0.4, the
 * sea 0.5, rain 1, and these.
 */
/** The clouds behind the land, as they are from below. */
export const CLOUDS_BEHIND = 0;
/** The far land, over the sea and the real ground it takes over from. */
export const LAND_BELOW = 0.6;
/** The clouds in front of the land, as they are from among them and above. */
export const CLOUDS_BEFORE = 0.7;
