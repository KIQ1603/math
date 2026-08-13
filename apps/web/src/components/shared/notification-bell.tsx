'use client';

import type { NotificationItem, PaginatedResult } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { io } from 'socket.io-client';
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
import { getAccessToken } from '@/lib/token-storage';
import { cn } from '@/lib/utils';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

/** Where clicking a notification should take the reader. Every notify() call
 * site today only ever targets students, so non-student roles just mark read
 * without navigating (these routes would 403 via RoleGuard for them anyway). */
function buildLink(n: NotificationItem, roleCode: string | undefined): string | null {
  if (roleCode !== 'student' || n.relatedId == null) return null;
  switch (n.relatedType) {
    case 'assignment':
      return `/student/assignments/${n.relatedId}`;
    case 'assignment_submission':
      return `/student/assignments/review/${n.relatedId}`;
    case 'class_announcement':
      return `/student/classes/${n.relatedId}`;
    case 'badge':
      return '/student/achievements';
    case 'payment':
      return '/student/membership';
    default:
      return null;
  }
}

export function NotificationBell() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { user } = useAuth();

  // Recent notifications regardless of read state — a read one must stay
  // visible (just styled differently), not vanish from the list.
  const notifications = useQuery({
    queryKey: ['notifications', 'list'],
    queryFn: () => apiClient.get<PaginatedResult<NotificationItem>>('/notifications/mine?limit=20'),
    refetchInterval: 30_000,
  });

  // Separate lightweight query for the exact unread badge count, since the
  // list above is capped at 20 and would undercount past that.
  const unreadCount = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () =>
      apiClient.get<PaginatedResult<NotificationItem>>('/notifications/mine?isRead=false&limit=1'),
    refetchInterval: 30_000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) => apiClient.patch(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => apiClient.post('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unread = unreadCount.data?.meta.total ?? 0;

  // Live push over the same Socket.IO server class-chat already uses — a new
  // notification shows up instantly instead of waiting out the 30s poll
  // above (which stays in place as a fallback for reconnects/missed events).
  useEffect(() => {
    const socket = io(`${API_URL}/notifications`, { auth: { token: getAccessToken() } });
    socket.on('notification', () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });
    return () => {
      socket.disconnect();
    };
  }, [queryClient]);

  function handleClick(n: NotificationItem) {
    if (!n.isRead) markReadMutation.mutate(n.id);
    const link = buildLink(n, user?.roleCode);
    if (link) router.push(link);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex h-9 w-9 items-center justify-center outline-none"
        aria-label="Thông báo"
      >
        <span className="relative flex h-5 w-5 items-center justify-center">
          <Bell className="h-5 w-5 text-ink" />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent2 px-1 text-[10px] font-bold text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[28rem] w-[calc(100vw-2rem)] max-w-96 overflow-y-auto">
        <div className="flex items-center justify-between px-2 py-1">
          <DropdownMenuLabel className="p-0">Thông báo</DropdownMenuLabel>
          {unread > 0 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                markAllReadMutation.mutate();
              }}
              className="text-xs text-accent-ink hover:underline"
            >
              Đánh dấu đã đọc hết
            </button>
          )}
        </div>
        <DropdownMenuSeparator />
        {notifications.data?.data.length === 0 && (
          <p className="px-2 py-3 text-center text-sm text-muted">Chưa có thông báo nào.</p>
        )}
        <div className="flex flex-col gap-1.5 py-1">
          {notifications.data?.data.map((n) => {
            const link = buildLink(n, user?.roleCode);
            return (
              <DropdownMenuItem
                key={n.id}
                onClick={() => handleClick(n)}
                className={cn(
                  'flex-col items-start gap-1 rounded-xl border px-3 py-2.5',
                  link ? 'cursor-pointer' : 'cursor-default',
                  n.isRead
                    ? 'border-line bg-transparent hover:bg-bg focus:bg-bg'
                    : 'border-accent/30 bg-accent/5 hover:bg-accent/10 focus:bg-accent/10',
                )}
              >
                <div className="flex w-full items-start gap-2">
                  {!n.isRead && (
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent2" />
                  )}
                  <span
                    className={cn(
                      'text-sm',
                      n.isRead ? 'font-medium text-muted' : 'font-bold text-ink',
                    )}
                  >
                    {n.title}
                  </span>
                </div>
                {n.body && (
                  <span className={cn('pl-3.5 text-xs', n.isRead ? 'text-muted/70' : 'text-muted')}>
                    {n.body}
                  </span>
                )}
                <span className="pl-3.5 text-[10px] text-muted/60">
                  {new Date(n.createdAt).toLocaleString('vi-VN')}
                </span>
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
