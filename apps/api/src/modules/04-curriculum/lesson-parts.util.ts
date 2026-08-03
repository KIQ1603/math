/** Progress-tracking key for a dynamic content block — lessons no longer have
 * a fixed set of parts (video/theory/pdf), just an ordered list of blocks of
 * arbitrary length, so "part" identity is the block's own id. */
export function blockPartKey(blockId: number): string {
  return `block-${blockId}`;
}

export function parseBlockPartKey(part: string): number | null {
  const match = /^block-(\d+)$/.exec(part);
  return match ? Number(match[1]) : null;
}

/** Which parts this lesson actually requires for "fully complete" — every
 * content block it has, plus 'examples' when there are any. Practice sets are
 * intentionally excluded: their completion is tracked separately via attempts. */
export function requiredLessonParts(blockIds: number[], hasExamples: boolean): string[] {
  return [...blockIds.map(blockPartKey), ...(hasExamples ? ['examples'] : [])];
}

/** A lesson with zero completable parts is never "all complete" via this path — it can only be marked done directly. */
export function allLessonPartsComplete(required: string[], completed: Set<string>): boolean {
  return required.length > 0 && required.every((part) => completed.has(part));
}
