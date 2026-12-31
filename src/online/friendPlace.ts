/**
 * Where the friend is, for the maps. A module-level store, like `roadField`: both mini-maps and
 * the big map ask, and none of them owns the answer.
 */
export const friendPlace = { isHere: false, name: "", x: 0, z: 0, yaw: 0 };

export type FriendPlace = Readonly<typeof friendPlace>;
