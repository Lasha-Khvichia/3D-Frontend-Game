import {
  isFiniteNumber,
  isNumberList,
  isPlainObject,
  isWholeNumber,
} from "../../../save/shapeChecks";
import { CROP_IDS } from "./cropKinds";
import type { Sown } from "./CropField";

/** Whether data read back from a save really is a list of sown squares. */
export function areSownSquares(data: unknown): data is readonly Sown[] {
  return Array.isArray(data) && data.every(isSown);
}

function isSown(value: unknown): value is Sown {
  return (
    isPlainObject(value) &&
    isWholeNumber(value.square) &&
    CROP_IDS.some((id) => id === value.kind) &&
    isFiniteNumber(value.sownAt) &&
    isNumberList(value.watered)
  );
}
