/**
 * Which attached questions a practice attempt is graded on. A random-N-of-M
 * set is always graded on exactly N questions — grading only what came back
 * would let a student send the one answer they know and score 10/10.
 * Returns null when `shownIds` is not a valid sample.
 */
export function pickServedQuestions<T extends { questionId: number }>(
  links: T[],
  sampleSize: number | null,
  shownIds: number[] | undefined,
  answeredIds: number[],
): T[] | null {
  if (sampleSize === null || sampleSize >= links.length) return links;
  const shown = new Set(shownIds ?? []);
  const served = links.filter((l) => shown.has(l.questionId));
  if (shown.size !== sampleSize || served.length !== sampleSize) return null;
  if (answeredIds.some((id) => !shown.has(id))) return null;
  return served;
}
