import { computeMembershipExtension } from './membership-extension.util';

describe('computeMembershipExtension', () => {
  it('creates a fresh membership starting now when none is active', () => {
    const now = new Date('2026-01-10T00:00:00.000Z');
    const result = computeMembershipExtension(null, { id: 1, durationDays: 30 }, now);
    expect(result).toEqual({
      mode: 'create',
      startAt: now,
      endAt: new Date('2026-02-09T00:00:00.000Z'),
    });
  });

  it('extends an active membership from its own endAt, not from now', () => {
    const now = new Date('2026-01-10T00:00:00.000Z');
    const active = { id: 42, planId: 1, endAt: new Date('2026-01-20T00:00:00.000Z') };
    const result = computeMembershipExtension(active, { id: 1, durationDays: 30 }, now);
    expect(result).toEqual({
      mode: 'extend',
      membershipId: 42,
      endAt: new Date('2026-02-19T00:00:00.000Z'),
    });
  });

  it('does not lose remaining days when stacking a renewal', () => {
    const now = new Date('2026-01-10T00:00:00.000Z');
    const active = { id: 1, planId: 1, endAt: new Date('2026-01-25T00:00:00.000Z') };
    const result = computeMembershipExtension(active, { id: 1, durationDays: 30 }, now);
    if (result.mode !== 'extend') throw new Error('expected extend');
    const remainingDaysBeforeRenewal = (active.endAt.getTime() - now.getTime()) / 86_400_000;
    const totalDaysAfterRenewal = (result.endAt.getTime() - now.getTime()) / 86_400_000;
    expect(totalDaysAfterRenewal).toBeCloseTo(remainingDaysBeforeRenewal + 30);
  });

  it('queues a different plan after the current one instead of extending it', () => {
    const now = new Date('2026-01-10T00:00:00.000Z');
    const active = { id: 7, planId: 1, endAt: new Date('2026-01-20T00:00:00.000Z') };
    expect(computeMembershipExtension(active, { id: 2, durationDays: 30 }, now)).toEqual({
      mode: 'create',
      startAt: active.endAt,
      endAt: new Date('2026-02-19T00:00:00.000Z'),
    });
  });

  it('handles a 1-year plan duration correctly', () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    const result = computeMembershipExtension(null, { id: 1, durationDays: 365 }, now);
    expect(result).toEqual({
      mode: 'create',
      startAt: now,
      endAt: new Date('2027-01-01T00:00:00.000Z'),
    });
  });
});
