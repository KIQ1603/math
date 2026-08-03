'use client';

import type { RoleCode } from '@mathverse/shared-types';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';

/** Client-side defense-in-depth alongside middleware.ts (which already gates by cookie). */
export function RoleGuard({ role, children }: { role: RoleCode; children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (user.roleCode !== role) {
      router.replace(`/${user.roleCode}/dashboard`);
    }
  }, [isLoading, user, role, router]);

  if (isLoading || !user || user.roleCode !== role) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted">Đang tải...</div>
    );
  }

  return <>{children}</>;
}
