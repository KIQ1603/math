'use client';
import type { AdminNavGroup } from '@/lib/nav-config';
import { LearningShell } from './learning-shell';
export function AdminShell({ navGroups, children }: { navGroups: AdminNavGroup[]; children: React.ReactNode }) {
  return <LearningShell role="admin" groups={navGroups}>{children}</LearningShell>;
}
