'use client';

import { AdminShell } from '@/components/shared/admin-shell';
import { RoleGuard } from '@/components/shared/role-guard';
import { ADMIN_NAV } from '@/lib/nav-config';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard role="admin">
      <AdminShell navGroups={ADMIN_NAV}>{children}</AdminShell>
    </RoleGuard>
  );
}
