'use client';
import type { NavItem } from '@/lib/nav-config';
import { LearningShell } from './learning-shell';
export function TeacherShell({ navItems, children }: { navItems: NavItem[]; children: React.ReactNode }) {
  return <LearningShell role="teacher" groups={[{ section: null, items: navItems }]}>{children}</LearningShell>;
}
