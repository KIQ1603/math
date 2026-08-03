const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: Date | null;
}

export function toDateOnlyUTC(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Pure streak transition: consecutive day → +1, gap or first activity → reset
 * to 1, same day again → no-op (returns null so the caller can skip the write).
 */
export function computeNextStreak(existing: StreakState | null, today: Date): StreakState | null {
  if (!existing) {
    return { currentStreak: 1, longestStreak: 1, lastActiveDate: today };
  }

  const last = existing.lastActiveDate;
  const isSameDay = last !== null && last.getTime() === today.getTime();
  if (isSameDay) return null;

  const isConsecutiveDay = last !== null && today.getTime() - last.getTime() === ONE_DAY_MS;
  const currentStreak = isConsecutiveDay ? existing.currentStreak + 1 : 1;

  return {
    currentStreak,
    longestStreak: Math.max(currentStreak, existing.longestStreak),
    lastActiveDate: today,
  };
}
