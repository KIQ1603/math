'use client';

import type { NotificationBroadcast } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useState } from 'react';
import { AdminButton, AdminCard, AdminInput, AdminSelect, AdminTextarea } from '@/components/shared/admin-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ApiError, apiClient } from '@/lib/api-client';

const dialogCls =
  'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-[#1e293b] dark:text-slate-100';

function ComposeDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [roleFilter, setRoleFilter] = useState<'' | 'student' | 'teacher'>('');
  const [error, setError] = useState<string | null>(null);

  const send = useMutation({
    mutationFn: () =>
      apiClient.post<{ sentTo: number }>('/admin/notifications/broadcast', {
        title,
        body: body || undefined,
        roleFilter: roleFilter || undefined,
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications', 'broadcasts'] });
      setOpen(false);
      setTitle('');
      setBody('');
      setRoleFilter('');
      alert(`Đã gửi thông báo tới ${data.sentTo} người dùng.`);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không gửi được thông báo'),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <AdminButton>
          <Send className="h-4 w-4" /> Soạn thông báo mới
        </AdminButton>
      </DialogTrigger>
      <DialogContent className={dialogCls}>
        <DialogHeader>
          <DialogTitle>Soạn thông báo mới</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Tiêu đề</label>
            <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Bảo trì hệ thống định kỳ..." />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Nội dung</label>
            <AdminTextarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Nội dung thông báo..." />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Đối tượng nhận</label>
            <AdminSelect value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as '' | 'student' | 'teacher')}>
              <option value="">Tất cả người dùng</option>
              <option value="student">Chỉ học sinh</option>
              <option value="teacher">Chỉ giáo viên</option>
            </AdminSelect>
            <p className="mt-1.5 text-xs text-slate-400">
              Chưa hỗ trợ &quot;theo khối lớp&quot; — schema hiện chưa lưu khối lớp của từng học sinh (lớp học không gắn grade_id), nên không có cách lọc chính xác theo khối.
            </p>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <AdminButton onClick={() => send.mutate()} disabled={!title.trim() || !body.trim() || send.isPending}>
            Gửi ngay
          </AdminButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminNotificationsPage() {
  const broadcasts = useQuery({
    queryKey: ['admin', 'notifications', 'broadcasts'],
    queryFn: () => apiClient.get<NotificationBroadcast[]>('/admin/notifications/broadcasts'),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800 dark:text-white">Thông báo broadcast</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Soạn thông báo gửi hàng loạt tới học sinh/giáo viên, theo dõi số lượt đọc.
          </p>
        </div>
        <ComposeDialog />
      </div>

      <AdminCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
                <th className="p-4 font-bold">Tiêu đề</th>
                <th className="p-4 font-bold">Đối tượng</th>
                <th className="p-4 text-center font-bold">Đã đọc / Chưa đọc</th>
                <th className="p-4 font-bold">Thời gian gửi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {broadcasts.data?.map((b) => (
                <tr key={b.id}>
                  <td className="p-4 font-bold text-slate-800 dark:text-white">{b.title}</td>
                  <td className="p-4 text-slate-600 dark:text-slate-300">{b.targetLabel}</td>
                  <td className="p-4 text-center font-mono">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{b.readCount.toLocaleString('vi-VN')}</span>
                    <span className="text-slate-400"> / </span>
                    <span className="text-slate-500">{b.unreadCount.toLocaleString('vi-VN')}</span>
                  </td>
                  <td className="p-4 font-mono text-xs text-slate-500 dark:text-slate-400">{new Date(b.createdAt).toLocaleString('vi-VN')}</td>
                </tr>
              ))}
              {broadcasts.data?.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-sm text-slate-400">Chưa gửi thông báo nào.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </div>
  );
}
