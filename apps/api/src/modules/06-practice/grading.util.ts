/**
 * docs/define.md PHẦN 5.4 step 4 — pure per-question grading, no essay support
 * (essay is rejected at practice_set attach-time, PHẦN 5.3).
 * Returns a 0..1 fraction: binary for single/multiple_choice/short_answer,
 * partial credit for true_false ("tính điểm theo số ý đúng").
 */
export function gradeAnswer(
  questionTypeCode: string,
  correctAnswer: unknown,
  studentAnswer: unknown,
): number {
  const correct = (correctAnswer ?? {}) as Record<string, unknown>;
  const given = (studentAnswer ?? {}) as Record<string, unknown>;

  switch (questionTypeCode) {
    case 'single_choice':
      return given.selectedOption != null && given.selectedOption === correct.correctOption ? 1 : 0;

    case 'multiple_choice': {
      const expected = new Set(asStringArray(correct.correctOptions));
      const actual = new Set(asStringArray(given.selectedOptions));
      if (expected.size === 0) return 0;
      if (expected.size !== actual.size) return 0;
      for (const opt of expected) if (!actual.has(opt)) return 0;
      return 1;
    }

    case 'true_false': {
      const keys = Object.keys(correct).filter((k) => typeof correct[k] === 'boolean');
      if (keys.length === 0) return 0;
      const matches = keys.filter((k) => given[k] === correct[k]).length;
      return matches / keys.length;
    }

    case 'short_answer': {
      const expected = normalize(correct.answer);
      const actual = normalize(given.answer);
      if (expected === null || actual === null) return 0;
      const expectedNum = Number(expected);
      const actualNum = Number(actual);
      if (!Number.isNaN(expectedNum) && !Number.isNaN(actualNum)) {
        return Math.abs(expectedNum - actualNum) <= 0.01 ? 1 : 0;
      }
      return expected === actual ? 1 : 0;
    }

    case 'grid_in': {
      // Box-by-box numeric answer — "." and "," are the same decimal separator here.
      const expected = normalizeGridAnswer(correct.answer);
      const actual = normalizeGridAnswer(given.answer);
      if (expected === null || actual === null) return 0;
      return expected === actual ? 1 : 0;
    }

    default:
      // essay and any future manually-graded type: not auto-gradable here.
      return 0;
  }
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function normalize(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value.trim().toLowerCase();
}

function normalizeGridAnswer(value: unknown): string | null {
  const base = normalize(value);
  if (base === null) return null;
  return base.replace(/,/g, '.');
}
