import {
  allLessonPartsComplete,
  blockPartKey,
  parseBlockPartKey,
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

describe('requiredLessonParts', () => {
  it('includes one entry per content block plus examples when present', () => {
    expect(requiredLessonParts([1, 2], false)).toEqual(['block-1', 'block-2']);
    expect(requiredLessonParts([1], true)).toEqual(['block-1', 'examples']);
  });

  it('returns an empty list for a lesson with no blocks and no examples', () => {
    expect(requiredLessonParts([], false)).toEqual([]);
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
