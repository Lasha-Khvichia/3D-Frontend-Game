/**
 * The snow section's step from version 1 to 2: its levels, 16 bits each in
 * base 64, went from an eighth of a millimetre a step to half a millimetre.
 * Never edited: saves written by version 1 are read by it for good.
 */
export function quarterLevels(old: unknown): unknown {
  const data = old as { blocks?: unknown };
  if (!Array.isArray(data?.blocks)) return old;
  return { ...data, blocks: data.blocks.map(quarterBlock) };
}

function quarterBlock(block: unknown): unknown {
  const { levels } = (block ?? {}) as { levels?: unknown };
  // Not what version 1 wrote: left as it is, for the section's own check to refuse.
  if (typeof levels !== "string" || !/^(?:[A-Za-z0-9+/]{4})+$/.test(levels.replaceAll("=", "A"))) {
    return block;
  }
  const bytes = Uint8Array.from(atob(levels), (letter) => letter.charCodeAt(0));
  const steps = new Uint16Array(bytes.buffer, 0, bytes.length >> 1);
  for (let at = 0; at < steps.length; at += 1) steps[at] = Math.round(steps[at]! / 4);
  return { ...(block as object), levels: btoa(String.fromCharCode(...bytes)) };
}
