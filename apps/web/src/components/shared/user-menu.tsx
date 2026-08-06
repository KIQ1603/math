'use client';

import type { UserMembership } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { Crown, LogOut, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import type { NavItem } from '@/lib/nav-config';
import { cn } from '@/lib/utils';

function initials(name: string | null, email: string) {
  const source = name?.trim() || email;
  return source
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('vi-VN');
}

const PROFILE_HREF: Record<string, string> = {
  student: '/student/profile',
  teacher: '/teacher/profile',
  admin: '/admin/profile',
};

export function UserMenu({ extraItems }: { extraItems?: NavItem[] }) {
  const { user, logout } = useAuth();
  const router = useRouter();

  // Membership purchase only exists for students today (no teacher plans/UI
  // yet) — skip the query entirely for other roles rather than show a
  // premium badge/upgrade link nothing on the other end can act on.
  const membership = useQuery({
    queryKey: ['memberships', 'mine'],
    queryFn: () => apiClient.get<UserMembership | null>('/memberships/mine'),
    enabled: user?.roleCode === 'student',
  });
  const isPremium = !!membership.data && new Date(membership.data.endAt) > new Date();

  if (!user) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'relative rounded-full outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-accent',
          isPremium ? 'p-[5px] shadow-md shadow-purple-500/30' : 'ring-2 ring-line ring-offset-2 ring-offset-bg2 hover:ring-accent',
        )}
        style={
          isPremium
            ? {
                background:
                  'conic-gradient(from 180deg, #f43f5e, #f59e0b, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #f43f5e)',
              }
            : undefined
        }
      >
        <Avatar className={isPremium ? 'ring-2 ring-bg2' : undefined}>
          {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.fullName ?? user.email} />}
          <AvatarFallback>{initials(user.fullName, user.email)}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <div className="font-semibold">{user.fullName ?? user.email}</div>
          <div className="font-normal text-muted">{user.email}</div>
          {isPremium && membership.data && (
            <div className="mt-1.5 flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400">
              <Crown className="h-3 w-3" />
              {membership.data.plan?.name ?? 'Premium'} · Hết hạn {formatDate(membership.data.endAt)}
            </div>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={PROFILE_HREF[user.roleCode] ?? '/student/profile'}>
            <User className="h-4 w-4" /> Hồ sơ
          </Link>
        </DropdownMenuItem>
        {user.roleCode === 'student' && !isPremium && (
          <DropdownMenuItem asChild>
            <Link href="/student/membership">
              <Crown className="h-4 w-4 text-amber-500" /> Nâng cấp lên Premium
            </Link>
          </DropdownMenuItem>
        )}
        {extraItems && extraItems.length > 0 && (
          <>
            <DropdownMenuSeparator />
            {extraItems.map((item) => (
              <DropdownMenuItem key={item.href} asChild>
                <Link href={item.href}>
                  <item.icon className="h-4 w-4" /> {item.label}
                </Link>
              </DropdownMenuItem>
            ))}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={async () => {
            await logout();
            router.push('/login');
          }}
        >
          <LogOut className="h-4 w-4" /> Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
