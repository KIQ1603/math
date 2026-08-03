'use client';

import { RoleGuard } from '@/components/shared/role-guard';
import { TeacherShell } from '@/components/shared/teacher-shell';
import { TEACHER_NAV } from '@/lib/nav-config';

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard role="teacher">
      <TeacherShell navItems={TEACHER_NAV}>{children}</TeacherShell>
    </RoleGuard>
  );
}
