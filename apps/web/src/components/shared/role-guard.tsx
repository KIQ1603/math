'use client';

import type { RoleCode } from '@mathverse/shared-types';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Loader } from '@/components/ui/loader';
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
    return <Loader fullscreen size="lg" />;
  }

  return <>{children}</>;
}
