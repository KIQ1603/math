/** Splits `total` into `count` shares, each rounded to 2 decimal places, that
 * sum EXACTLY back to `total` — a naive `total / count` rounded per-share
 * would otherwise drift (e.g. 10/3 → 3.33+3.33+3.33 = 9.99, not 10). Works in
 * integer "cents" (hundredths) internally and hands any leftover cent(s) to
 * the first few shares so the remainder is spread as evenly as possible. */
export function evenSplitPoints(total: number, count: number): number[] {
  if (count <= 0) return [];
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / count);
  const remainder = cents - base * count;
  return Array.from({ length: count }, (_, i) => (base + (i < remainder ? 1 : 0)) / 100);
}
