import { pickServedQuestions } from './served-questions.util';

const links = [1, 2, 3, 4].map((questionId) => ({ questionId }));

describe('pickServedQuestions', () => {
  it('grades every question of a fixed set', () => {
    expect(pickServedQuestions(links, null, undefined, [1])).toHaveLength(4);
  });

  it('grades the whole sample even when only one question was answered', () => {
    expect(pickServedQuestions(links, 3, [1, 2, 3], [1])).toHaveLength(3);
  });

  it('rejects a sample of the wrong size', () => {
    expect(pickServedQuestions(links, 3, [1], [1])).toBeNull();
    expect(pickServedQuestions(links, 3, undefined, [1])).toBeNull();
  });

  it('rejects ids outside the set and answers outside the sample', () => {
    expect(pickServedQuestions(links, 2, [1, 99], [])).toBeNull();
    expect(pickServedQuestions(links, 2, [1, 2], [3])).toBeNull();
  });
});
