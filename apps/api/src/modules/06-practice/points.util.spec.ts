import { evenSplitPoints } from './points.util';

describe('evenSplitPoints', () => {
  it('splits evenly when it divides cleanly', () => {
    expect(evenSplitPoints(10, 2)).toEqual([5, 5]);
    expect(evenSplitPoints(10, 5)).toEqual([2, 2, 2, 2, 2]);
  });

  it('spreads the leftover cents across the first shares so the total is exact', () => {
    const shares = evenSplitPoints(10, 3);
    expect(shares).toEqual([3.34, 3.33, 3.33]);
    expect(shares.reduce((sum, s) => sum + s, 0)).toBeCloseTo(10, 2);
  });

  it('handles a single share and zero count', () => {
    expect(evenSplitPoints(10, 1)).toEqual([10]);
    expect(evenSplitPoints(10, 0)).toEqual([]);
  });
});
