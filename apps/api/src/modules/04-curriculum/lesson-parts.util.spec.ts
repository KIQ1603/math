import {
  allLessonPartsComplete,
  blockPartKey,
  parseBlockPartKey,
  parsePracticePartKey,
  practicePartKey,
  requiredLessonParts,
} from './lesson-parts.util';

describe('blockPartKey / parseBlockPartKey', () => {
  it('round-trips a block id through its part key', () => {
    expect(blockPartKey(42)).toBe('block-42');
    expect(parseBlockPartKey('block-42')).toBe(42);
  });

  it('returns null for a part string that is not a block key', () => {
    expect(parseBlockPartKey('examples')).toBeNull();
    expect(parseBlockPartKey('discussion')).toBeNull();
    expect(parseBlockPartKey('block-abc')).toBeNull();
  });
});

describe('practicePartKey / parsePracticePartKey', () => {
  it('round-trips a practice set id through its part key', () => {
    expect(practicePartKey(7)).toBe('practice-7');
    expect(parsePracticePartKey('practice-7')).toBe(7);
  });

  it('returns null for a part string that is not a practice key', () => {
    expect(parsePracticePartKey('block-7')).toBeNull();
    expect(parsePracticePartKey('examples')).toBeNull();
  });
});

describe('requiredLessonParts', () => {
  it('includes one entry per content block plus examples when present', () => {
    expect(requiredLessonParts([1, 2], false)).toEqual(['block-1', 'block-2']);
    expect(requiredLessonParts([1], true)).toEqual(['block-1', 'examples']);
  });

  it('includes one entry per practice set too, ordered blocks then practice then examples', () => {
    expect(requiredLessonParts([1], false, [5, 6])).toEqual(['block-1', 'practice-5', 'practice-6']);
    expect(requiredLessonParts([1], true, [5])).toEqual(['block-1', 'practice-5', 'examples']);
  });

  it('returns an empty list for a lesson with no blocks, practice sets, or examples', () => {
    expect(requiredLessonParts([], false)).toEqual([]);
    expect(requiredLessonParts([], false, [])).toEqual([]);
  });
});

describe('allLessonPartsComplete', () => {
  it('is true once every required part is in the completed set', () => {
    expect(allLessonPartsComplete(['block-1', 'block-2'], new Set(['block-1', 'block-2']))).toBe(
      true,
    );
  });

  it('is false when some required parts are still missing', () => {
    expect(allLessonPartsComplete(['block-1', 'block-2'], new Set(['block-1']))).toBe(false);
  });

  it('is false for a lesson with no required parts — never auto-completes from an empty set', () => {
    expect(allLessonPartsComplete([], new Set())).toBe(false);
  });

  it('ignores extra entries in the completed set beyond what is required', () => {
    expect(allLessonPartsComplete(['block-1'], new Set(['block-1', 'examples']))).toBe(true);
  });
});
