import { gradeAnswer } from './grading.util';

describe('gradeAnswer', () => {
  describe('single_choice', () => {
    const correct = { correctOption: 'B' };

    it('gives full credit for the correct option', () => {
      expect(gradeAnswer('single_choice', correct, { selectedOption: 'B' })).toBe(1);
    });

    it('gives zero credit for a wrong option', () => {
      expect(gradeAnswer('single_choice', correct, { selectedOption: 'A' })).toBe(0);
    });

    it('gives zero credit when nothing was answered', () => {
      expect(gradeAnswer('single_choice', correct, undefined)).toBe(0);
      expect(gradeAnswer('single_choice', correct, {})).toBe(0);
    });
  });

  describe('multiple_choice', () => {
    const correct = { correctOptions: ['A', 'C'] };

    it('gives full credit for an exact set match regardless of order', () => {
      expect(gradeAnswer('multiple_choice', correct, { selectedOptions: ['C', 'A'] })).toBe(1);
    });

    it('gives zero credit for a partial selection (missing one correct option)', () => {
      expect(gradeAnswer('multiple_choice', correct, { selectedOptions: ['A'] })).toBe(0);
    });

    it('gives zero credit for an over-selection (extra wrong option included)', () => {
      expect(gradeAnswer('multiple_choice', correct, { selectedOptions: ['A', 'C', 'D'] })).toBe(0);
    });

    it('gives zero credit when the correct answer set is empty/malformed', () => {
      expect(gradeAnswer('multiple_choice', {}, { selectedOptions: [] })).toBe(0);
    });
  });

  describe('true_false', () => {
    const correct = { a: true, b: false, c: true, d: false };

    it('gives full credit when every sub-item matches', () => {
      expect(gradeAnswer('true_false', correct, { a: true, b: false, c: true, d: false })).toBe(1);
    });

    it('gives partial credit proportional to correct sub-items', () => {
      // 2 out of 4 sub-items correct (a right, b right, c wrong, d wrong)
      expect(gradeAnswer('true_false', correct, { a: true, b: false, c: false, d: true })).toBe(0.5);
    });

    it('gives zero credit when every sub-item is wrong', () => {
      expect(gradeAnswer('true_false', correct, { a: false, b: true, c: false, d: true })).toBe(0);
    });

    it('treats a missing sub-answer as incorrect rather than throwing', () => {
      expect(gradeAnswer('true_false', correct, { a: true })).toBe(0.25);
    });

    it('gives zero credit when the correct answer has no boolean keys', () => {
      expect(gradeAnswer('true_false', {}, { a: true })).toBe(0);
    });
  });

  describe('short_answer', () => {
    it('matches an exact string', () => {
      expect(gradeAnswer('short_answer', { answer: 'Ha Noi' }, { answer: 'Ha Noi' })).toBe(1);
    });

    it('is case-insensitive and trims whitespace', () => {
      expect(gradeAnswer('short_answer', { answer: 'Ha Noi' }, { answer: '  ha noi  ' })).toBe(1);
    });

    it('accepts numeric answers within a ±0.01 tolerance', () => {
      expect(gradeAnswer('short_answer', { answer: '3.14' }, { answer: '3.145' })).toBe(1);
      expect(gradeAnswer('short_answer', { answer: '8' }, { answer: '8.0' })).toBe(1);
    });

    it('rejects numeric answers outside the tolerance', () => {
      expect(gradeAnswer('short_answer', { answer: '3.14' }, { answer: '3.2' })).toBe(0);
    });

    it('rejects a non-matching non-numeric string', () => {
      expect(gradeAnswer('short_answer', { answer: 'Ha Noi' }, { answer: 'Sai Gon' })).toBe(0);
    });

    it('gives zero credit when either side is missing/non-string', () => {
      expect(gradeAnswer('short_answer', {}, { answer: '8' })).toBe(0);
      expect(gradeAnswer('short_answer', { answer: '8' }, {})).toBe(0);
    });
  });

  describe('grid_in', () => {
    it('matches an exact string', () => {
      expect(gradeAnswer('grid_in', { answer: '4.15' }, { answer: '4.15' })).toBe(1);
    });

    it('treats "." and "," as the same decimal separator, in either direction', () => {
      expect(gradeAnswer('grid_in', { answer: '4.15' }, { answer: '4,15' })).toBe(1);
      expect(gradeAnswer('grid_in', { answer: '4,15' }, { answer: '4.15' })).toBe(1);
    });

    it('rejects a mismatched answer', () => {
      expect(gradeAnswer('grid_in', { answer: '4.15' }, { answer: '4.16' })).toBe(0);
    });

    it('rejects an answer with a different number of digits', () => {
      expect(gradeAnswer('grid_in', { answer: '4.15' }, { answer: '4.1' })).toBe(0);
    });

    it('gives zero credit when either side is missing/non-string', () => {
      expect(gradeAnswer('grid_in', {}, { answer: '4.15' })).toBe(0);
      expect(gradeAnswer('grid_in', { answer: '4.15' }, {})).toBe(0);
    });
  });

  describe('essay (not auto-gradable)', () => {
    it('always returns zero — essays are graded manually by a teacher', () => {
      expect(gradeAnswer('essay', { anything: true }, { text: 'bai lam cua hoc sinh' })).toBe(0);
    });
  });

  describe('unknown question type', () => {
    it('falls back to zero rather than throwing', () => {
      expect(gradeAnswer('some_future_type', {}, {})).toBe(0);
    });
  });
});
