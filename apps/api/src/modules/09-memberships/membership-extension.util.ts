const DAY_MS = 86_400_000;

export type MembershipExtensionResult =
  | { mode: 'extend'; membershipId: number; endAt: Date }
  | { mode: 'create'; startAt: Date; endAt: Date };

/**
 * `latest` is the user's active membership that ends last, if any. Renewing the
 * same plan stacks onto it. Buying a different plan creates its own record
 * queued after it, so remaining days aren't lost and the new plan is recorded
 * as what was actually bought.
 */
export function computeMembershipExtension(
  latest: { id: number; planId: number; endAt: Date } | null,
  plan: { id: number; durationDays: number },
  now: Date,
): MembershipExtensionResult {
  const durationMs = plan.durationDays * DAY_MS;
  if (latest && latest.planId === plan.id) {
    return {
      mode: 'extend',
      membershipId: latest.id,
      endAt: new Date(latest.endAt.getTime() + durationMs),
    };
  }
  const startAt = latest ? latest.endAt : now;
  return { mode: 'create', startAt, endAt: new Date(startAt.getTime() + durationMs) };
}
