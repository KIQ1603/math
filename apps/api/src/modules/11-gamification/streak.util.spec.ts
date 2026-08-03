import { computeNextStreak, toDateOnlyUTC } from './streak.util';

const day = (iso: string) => toDateOnlyUTC(new Date(iso));

describe('computeNextStreak', () => {
  it('starts a streak of 1 on first-ever activity', () => {
    const result = computeNextStreak(null, day('2026-01-10'));
    expect(result).toEqual({ currentStreak: 1, longestStreak: 1, lastActiveDate: day('2026-01-10') });
  });

  it('increments the streak on a consecutive day', () => {
    const existing = { currentStreak: 3, longestStreak: 5, lastActiveDate: day('2026-01-10') };
    const result = computeNextStreak(existing, day('2026-01-11'));
    expect(result).toEqual({ currentStreak: 4, longestStreak: 5, lastActiveDate: day('2026-01-11') });
  });

  it('raises longestStreak once currentStreak overtakes it', () => {
    const existing = { currentStreak: 5, longestStreak: 5, lastActiveDate: day('2026-01-10') };
    const result = computeNextStreak(existing, day('2026-01-11'));
    expect(result).toEqual({ currentStreak: 6, longestStreak: 6, lastActiveDate: day('2026-01-11') });
  });

  it('resets the streak to 1 after a gap of more than one day', () => {
    const existing = { currentStreak: 10, longestStreak: 10, lastActiveDate: day('2026-01-05') };
    const result = computeNextStreak(existing, day('2026-01-10'));
    expect(result).toEqual({ currentStreak: 1, longestStreak: 10, lastActiveDate: day('2026-01-10') });
  });

  it('returns null (no-op) when activity happens again on the same day', () => {
    const existing = { currentStreak: 3, longestStreak: 5, lastActiveDate: day('2026-01-10') };
    const result = computeNextStreak(existing, day('2026-01-10'));
    expect(result).toBeNull();
  });

  it('resets to 1 if today is somehow before the last active date (clock skew)', () => {
    const existing = { currentStreak: 4, longestStreak: 4, lastActiveDate: day('2026-01-10') };
    const result = computeNextStreak(existing, day('2026-01-09'));
    expect(result?.currentStreak).toBe(1);
  });
});
