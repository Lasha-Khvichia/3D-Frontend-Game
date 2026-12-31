/**
 * How a door or a pair of shutters was left: shut at 0, open at 1, or at -1 for a door
 * pushed the other way, and whether its bar or its bolt is down.
 */
export type OpeningState = { readonly open: number; readonly locked: boolean };
