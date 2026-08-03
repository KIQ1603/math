import { sample, shuffle } from './shuffle.util';

describe('shuffle', () => {
  it('preserves every element and the original length', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const result = shuffle(input);
    expect(result).toHaveLength(input.length);
    expect([...result].sort()).toEqual([...input].sort());
  });

  it('does not mutate the input array', () => {
    const input = [1, 2, 3, 4, 5];
    const original = [...input];
    shuffle(input);
    expect(input).toEqual(original);
  });

  it('actually reorders elements at least some of the time (not a no-op)', () => {
    const input = Array.from({ length: 20 }, (_, i) => i);
    // A correct shuffle of 20 items landing in the exact original order by
    // chance is astronomically unlikely; if every one of 20 trials matches,
    // shuffle() is broken (e.g. returning a copy without permuting).
    const anyDifferent = Array.from({ length: 20 }).some(() => {
      const result = shuffle(input);
      return result.some((v, i) => v !== input[i]);
    });
    expect(anyDifferent).toBe(true);
  });
});

describe('sample', () => {
  it('returns exactly the requested count with no duplicates, all from the source', () => {
    const input = [10, 20, 30, 40, 50, 60];
    const result = sample(input, 3);
    expect(result).toHaveLength(3);
    expect(new Set(result).size).toBe(3);
    for (const v of result) expect(input).toContain(v);
  });

  it('returns every element (shuffled) when count >= input length', () => {
    const input = [1, 2, 3];
    const result = sample(input, 10);
    expect(result).toHaveLength(3);
    expect([...result].sort()).toEqual(input);
  });

  it('returns an empty array when count is 0', () => {
    expect(sample([1, 2, 3], 0)).toEqual([]);
  });
});
