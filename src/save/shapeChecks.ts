/**
 * Small tests for data read back from a save. A save can hold anything: a file
 * from an older build, one edited by hand, or one cut short. Nothing from it
 * reaches the game until one of these has said what it is.
 */

/** An object with string keys, not an array and not null. */
export type PlainObject = { readonly [key: string]: unknown };

export function isPlainObject(value: unknown): value is PlainObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A number that is not NaN and not infinite. */
export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isWholeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

export function isNumberList(value: unknown): value is readonly number[] {
  return Array.isArray(value) && value.every(isFiniteNumber);
}

export function isTextList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((one) => typeof one === "string");
}

/** An object whose every value is a number: a count or an hour by name. */
export function isNumberRecord(value: unknown): value is Readonly<Record<string, number>> {
  return isPlainObject(value) && Object.values(value).every(isFiniteNumber);
}
