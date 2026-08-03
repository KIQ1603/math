'use client';

import { HeaderShell } from '@/components/shared/header-shell';
import { RoleGuard } from '@/components/shared/role-guard';
import { STUDENT_MENU_EXTRA, STUDENT_NAV } from '@/lib/nav-config';
import { TakeFlowProvider } from '@/lib/take-flow-context';

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard role="student">
      <TakeFlowProvider>
        <HeaderShell navItems={STUDENT_NAV} menuExtraItems={STUDENT_MENU_EXTRA} title="SpeedUp">
          {children}
        </HeaderShell>
      </TakeFlowProvider>
    </RoleGuard>
  );
}
