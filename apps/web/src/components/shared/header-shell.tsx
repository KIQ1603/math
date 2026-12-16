'use client';
import type { NavItem } from '@/lib/nav-config';
import { LearningShell } from './learning-shell';
export function HeaderShell({ navItems, menuExtraItems, children }: {
  navItems: NavItem[]; menuExtraItems?: NavItem[]; title: string; children: React.ReactNode;
}) {
  return <LearningShell role="student" groups={[{ section: null, items: navItems }]} extraItems={menuExtraItems}>{children}</LearningShell>;
}
