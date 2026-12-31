/** "42 cm, +0.26 mm/s": how deep the snow lies, and what each real second adds or takes. */
export function formatSnow(centimetres: number, millimetresASecond: number): string {
  const sign = millimetresASecond > 0 ? "+" : "−";
  const rate = Math.abs(millimetresASecond).toFixed(2);
  return rate === "0.00" ? `${centimetres} cm` : `${centimetres} cm, ${sign}${rate} mm/s`;
}

/** "95 kg, sinks 31 cm": the player with all they carry, and what the snow here does under that. */
export function formatWeight(kilograms: number, centimetres: number): string {
  return centimetres > 0 ? `${kilograms} kg, sinks ${centimetres} cm` : `${kilograms} kg`;
}

/** "river 20 cm, sea 12 cm", without the one that is open. */
export function formatIce(river: number, sea: number): string {
  const parts = [river > 0 ? `river ${river} cm` : "", sea > 0 ? `sea ${sea} cm` : ""];
  return parts.filter(Boolean).join(", ");
}
