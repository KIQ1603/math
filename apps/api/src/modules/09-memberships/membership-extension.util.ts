const DAY_MS = 86_400_000;

export type MembershipExtensionResult =
  | { mode: 'extend'; membershipId: number; endAt: Date }
  | { mode: 'create'; startAt: Date; endAt: Date };

/**
 * A completed payment either extends the user's current active membership
 * (stacking the new duration on top of its existing endAt, so remaining
 * days aren't lost) or starts a fresh one from `now` if none is active.
 */
export function computeMembershipExtension(
  activeMembership: { id: number; endAt: Date } | null,
  plan: { durationDays: number },
  now: Date,
): MembershipExtensionResult {
  const durationMs = plan.durationDays * DAY_MS;
  if (activeMembership) {
    return {
      mode: 'extend',
      membershipId: activeMembership.id,
      endAt: new Date(activeMembership.endAt.getTime() + durationMs),
    };
  }
  return { mode: 'create', startAt: now, endAt: new Date(now.getTime() + durationMs) };
}
