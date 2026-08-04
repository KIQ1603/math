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

/** Practice sets aren't marked done by an explicit student click — they're
 * required-but-auto-completed the moment a `PracticeAttempt` is submitted
 * (see LessonsService.markCompletedFromPractice). */
export function practicePartKey(practiceSetId: number): string {
  return `practice-${practiceSetId}`;
}

export function parsePracticePartKey(part: string): number | null {
  const match = /^practice-(\d+)$/.exec(part);
  return match ? Number(match[1]) : null;
}

/** Which parts this lesson actually requires for "fully complete" — every
 * content block, every practice set (auto-completed on first attempt, not
 * student-clickable — see `parsePracticePartKey` callers), plus 'examples'
 * when there are any. */
export function requiredLessonParts(
  blockIds: number[],
  hasExamples: boolean,
  practiceSetIds: number[] = [],
): string[] {
  return [
    ...blockIds.map(blockPartKey),
    ...practiceSetIds.map(practicePartKey),
    ...(hasExamples ? ['examples'] : []),
  ];
}

/** A lesson with zero completable parts is never "all complete" via this path — it can only be marked done directly. */
export function allLessonPartsComplete(required: string[], completed: Set<string>): boolean {
  return required.length > 0 && required.every((part) => completed.has(part));
}
