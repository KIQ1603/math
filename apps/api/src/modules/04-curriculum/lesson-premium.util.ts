/** Walks a chain of nullable overrides from most to least specific and returns
 * the first non-null one. Nothing set anywhere means premium (the global default) —
 * content is gated unless something explicitly frees it. */
export function resolvePremium(levels: (boolean | null | undefined)[]): boolean {
  for (const level of levels) {
    if (level !== null && level !== undefined) return level;
  }
  return true;
}
