/** Cascades a chain of nullable overrides top-down, NOT bottom-up inheritance:
 * callers pass `levels` ordered from most specific (own row) to least specific
 * (highest ancestor — e.g. [block, lesson, chapter/topic, textbookSet/topicGroup]),
 * but the HIGHEST ancestor that sets a value wins over everything below it, not
 * the other way round. A locked "chương trình" locks every chapter/lesson/bài
 * luyện tập underneath it regardless of what those set for themselves; a free
 * one frees everything underneath it the same way. A level's own value only
 * takes effect once every level above it is unset (null/undefined). Nothing
 * set anywhere means premium (the global default) — content is gated unless
 * something explicitly frees it. */
export function resolvePremium(levels: (boolean | null | undefined)[]): boolean {
  for (let i = levels.length - 1; i >= 0; i--) {
    const level = levels[i];
    if (level !== null && level !== undefined) return level;
  }
  return true;
}
