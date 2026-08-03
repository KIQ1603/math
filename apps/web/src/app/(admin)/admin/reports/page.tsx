'use client';

import type { AdminClassMessage, AdminLessonComment } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AdminBadge, AdminCard } from '@/components/shared/admin-ui';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';

function CommentsTab() {
  const queryClient = useQueryClient();
  const comments = useQuery({
    queryKey: ['admin', 'reports', 'comments'],
    queryFn: () => apiClient.get<AdminLessonComment[]>('/admin/reports/comments'),
  });
  const toggle = useMutation({
    mutationFn: (c: AdminLessonComment) =>
      apiClient.patch(`/admin/reports/comments/${c.id}/${c.isHidden ? 'unhide' : 'hide'}`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'reports', 'comments'] }),
  });

  return (
    <AdminCard className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
              <th className="p-4 font-bold">Nội dung bình luận</th>
              <th className="p-4 font-bold">Người viết</th>
              <th className="p-4 font-bold">Bài học</th>
              <th className="p-4 text-center font-bold">Trạng thái</th>
              <th className="p-4 text-right font-bold">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {comments.data?.map((c) => (
              <tr key={c.id}>
                <td className="max-w-xs p-4"><p className="line-clamp-2 text-slate-700 dark:text-slate-300">{c.content}</p></td>
                <td className="p-4 font-bold text-slate-800 dark:text-white">{c.user.fullName ?? c.user.email}</td>
                <td className="p-4 text-xs text-slate-500 dark:text-slate-400">{c.lesson.title}</td>
                <td className="p-4 text-center">
                  <AdminBadge variant={c.isHidden ? 'muted' : 'warning'}>{c.isHidden ? 'Đã ẩn' : 'Đang hiển thị'}</AdminBadge>
                </td>
                <td className="p-4 text-right">
                  <button
                    onClick={() => toggle.mutate(c)}
                    className={cn('text-xs font-bold', c.isHidden ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500')}
                  >
                    {c.isHidden ? 'Khôi phục' : 'Duyệt ẩn'}
                  </button>
                </td>
              </tr>
            ))}
            {comments.data?.length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-sm text-slate-400">Chưa có bình luận nào.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </AdminCard>
  );
}

function MessagesTab() {
  const queryClient = useQueryClient();
  const messages = useQuery({
    queryKey: ['admin', 'reports', 'messages'],
    queryFn: () => apiClient.get<AdminClassMessage[]>('/admin/reports/messages'),
  });
  const toggle = useMutation({
    mutationFn: (m: AdminClassMessage) =>
      apiClient.patch(`/admin/reports/messages/${m.id}/${m.isDeleted ? 'unhide' : 'hide'}`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'reports', 'messages'] }),
  });

  return (
    <AdminCard className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
              <th className="p-4 font-bold">Nội dung tin nhắn</th>
              <th className="p-4 font-bold">Người gửi</th>
              <th className="p-4 font-bold">Lớp học</th>
              <th className="p-4 text-center font-bold">Trạng thái</th>
              <th className="p-4 text-right font-bold">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {messages.data?.map((m) => (
              <tr key={m.id}>
                <td className="max-w-xs p-4"><p className="line-clamp-2 text-slate-700 dark:text-slate-300">{m.content}</p></td>
                <td className="p-4 font-bold text-slate-800 dark:text-white">{m.sender.fullName ?? m.sender.email}</td>
                <td className="p-4 text-xs text-slate-500 dark:text-slate-400">{m.class.name}</td>
                <td className="p-4 text-center">
                  <AdminBadge variant={m.isDeleted ? 'muted' : 'warning'}>{m.isDeleted ? 'Đã ẩn' : 'Đang hiển thị'}</AdminBadge>
                </td>
                <td className="p-4 text-right">
                  <button
                    onClick={() => toggle.mutate(m)}
                    className={cn('text-xs font-bold', m.isDeleted ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500')}
                  >
                    {m.isDeleted ? 'Khôi phục' : 'Duyệt ẩn'}
                  </button>
                </td>
              </tr>
            ))}
            {messages.data?.length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-sm text-slate-400">Chưa có tin nhắn nào.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </AdminCard>
  );
}

export default function AdminReportsPage() {
  const [tab, setTab] = useState<'comments' | 'messages'>('comments');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800 dark:text-white">Báo cáo vi phạm</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Kiểm duyệt bình luận bài học và tin nhắn lớp học. Chưa có cơ chế học sinh/giáo viên tự report — đây là nơi
          admin tự rà soát và ẩn/khôi phục nội dung.
        </p>
      </div>

      <div className="flex gap-6 border-b border-slate-200 dark:border-slate-700">
        {(['comments', 'messages'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              'border-b-2 pb-3 text-sm font-bold transition-colors',
              tab === t ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400' : 'border-transparent text-slate-500 dark:text-slate-400',
            )}
          >
            {t === 'comments' ? 'Bình luận bài học' : 'Tin nhắn lớp học'}
          </button>
        ))}
      </div>

      {tab === 'comments' ? <CommentsTab /> : <MessagesTab />}
    </div>
  );
}
