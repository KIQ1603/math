'use client';

import type { AdminUserMembership } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AdminBadge, AdminButton, AdminCard, AdminInput, AdminSelect, AdminTextarea } from '@/components/shared/admin-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiClient } from '@/lib/api-client';
import { useSessionState } from '@/lib/use-session-state';
import { Loader } from '@/components/ui/loader';

const dialogCls =
  'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-[#1e293b] dark:text-slate-100';

const STATUS_LABEL: Record<string, { label: string; variant: 'success' | 'muted' | 'destructive' }> = {
  active: { label: 'Đang hoạt động', variant: 'success' },
  expired: { label: 'Đã hết hạn', variant: 'muted' },
  cancelled: { label: 'Đã hủy', variant: 'destructive' },
};

function RenewDialog({
  membership,
  onClose,
}: {
  membership: AdminUserMembership | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [days, setDays] = useState('30');
  const [reason, setReason] = useState('');

  const renew = useMutation({
    mutationFn: () =>
      apiClient.patch(`/admin/user-memberships/${membership!.id}/renew`, { days: Number(days), reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'user-memberships'] });
      onClose();
    },
  });

  return (
    <Dialog open={!!membership} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={dialogCls}>
        <DialogHeader>
          <DialogTitle>Gia hạn thủ công</DialogTitle>
        </DialogHeader>
        {membership && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
              <p className="font-bold text-slate-800 dark:text-white">{membership.user.fullName ?? membership.user.email}</p>
              <p className="text-xs text-slate-500">
                Gói hiện tại: {membership.plan.name} — hết hạn {new Date(membership.endAt).toLocaleDateString('vi-VN')}
              </p>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                Gia hạn thêm (ngày)
              </label>
              <AdminInput type="number" value={days} onChange={(e) => setDays(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                Lý do (nội bộ, bắt buộc)
              </label>
              <AdminTextarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="VD: Hỗ trợ do lỗi thanh toán tháng trước" />
            </div>
            <AdminButton onClick={() => renew.mutate()} disabled={!reason.trim() || renew.isPending}>
              Xác nhận gia hạn
            </AdminButton>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CancelDialog({
  membership,
  onClose,
}: {
  membership: AdminUserMembership | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');

  const cancel = useMutation({
    mutationFn: () => apiClient.patch(`/admin/user-memberships/${membership!.id}/cancel`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'user-memberships'] });
      onClose();
    },
  });

  return (
    <Dialog open={!!membership} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={dialogCls}>
        <DialogHeader>
          <DialogTitle>Hủy gói người dùng</DialogTitle>
        </DialogHeader>
        {membership && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Hủy gói của <strong>{membership.user.fullName ?? membership.user.email}</strong>? Người dùng sẽ mất quyền lợi ngay lập tức.
            </p>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                Lý do (bắt buộc)
              </label>
              <AdminTextarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <AdminButton variant="destructive" onClick={() => cancel.mutate()} disabled={!reason.trim() || cancel.isPending}>
              Xác nhận hủy gói
            </AdminButton>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SubscriptionsContent() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  // "Xem lịch sử gói" on admin/users deep-links here with ?search=<email> —
  // that takes priority as the initial value, sessionStorage only takes over
  // for plain back-navigation afterwards (see lib/use-session-state.ts).
  const [search, setSearch] = useSessionState('mv:filters:admin-subscriptions:search', '');
  useEffect(() => {
    const fromUrl = searchParams.get('search');
    if (fromUrl) setSearch(fromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [status, setStatus] = useSessionState('mv:filters:admin-subscriptions:status', 'all');
  const [renewTarget, setRenewTarget] = useState<AdminUserMembership | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AdminUserMembership | null>(null);

  const memberships = useQuery({
    queryKey: ['admin', 'user-memberships'],
    queryFn: () => apiClient.get<AdminUserMembership[]>('/admin/user-memberships'),
  });

  const reactivate = useMutation({
    mutationFn: (id: number) => apiClient.patch(`/admin/user-memberships/${id}/reactivate`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'user-memberships'] }),
  });

  const filtered = (memberships.data ?? []).filter((m) => {
    if (search) {
      const q = search.toLowerCase();
      if (!m.user.fullName?.toLowerCase().includes(q) && !m.user.email.toLowerCase().includes(q)) return false;
    }
    if (status !== 'all' && m.status !== status) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800 dark:text-white">Gói của người dùng (user_memberships)</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Gia hạn/hủy gói thủ công cho trường hợp hỗ trợ khách hàng, không qua thanh toán bình thường.
        </p>
      </div>

      <AdminCard className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <AdminInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tên, email người dùng..." className="flex-1" />
        <AdminSelect value={status} onChange={(e) => setStatus(e.target.value)} className="lg:w-56">
          <option value="all">Mọi trạng thái</option>
          <option value="active">Đang hoạt động</option>
          <option value="expired">Đã hết hạn</option>
          <option value="cancelled">Đã hủy</option>
        </AdminSelect>
      </AdminCard>

      <AdminCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
                <th className="p-4 font-bold">Người dùng</th>
                <th className="p-4 font-bold">Gói đang dùng</th>
                <th className="p-4 font-bold">Ngày hết hạn</th>
                <th className="p-4 text-center font-bold">Trạng thái</th>
                <th className="p-4 text-right font-bold">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filtered.map((m) => {
                const statusInfo = STATUS_LABEL[m.status] ?? STATUS_LABEL.expired;
                const originTxId = m.payments[0]?.id;
                return (
                  <tr key={m.id}>
                    <td className="p-4">
                      <p className="font-bold text-slate-800 dark:text-white">{m.user.fullName ?? '—'}</p>
                      <p className="text-xs text-slate-500">{m.user.email}</p>
                    </td>
                    <td className="p-4 font-bold text-indigo-600 dark:text-indigo-400">{m.plan.name}</td>
                    <td className="p-4 font-mono text-slate-700 dark:text-slate-300">{new Date(m.endAt).toLocaleDateString('vi-VN')}</td>
                    <td className="p-4 text-center">
                      <AdminBadge variant={statusInfo.variant}>{statusInfo.label}</AdminBadge>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-3 whitespace-nowrap">
                        {originTxId && (
                          <Link
                            href={`/admin/payments?search=${originTxId}`}
                            title="Xem giao dịch gốc"
                            className="text-xs font-bold text-slate-500 hover:text-indigo-600 dark:text-slate-400"
                          >
                            #TRX-{originTxId}
                          </Link>
                        )}
                        <button onClick={() => setRenewTarget(m)} className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                          Gia hạn
                        </button>
                        {m.status !== 'cancelled' ? (
                          <button onClick={() => setCancelTarget(m)} className="text-xs font-bold text-red-500">
                            Hủy gói
                          </button>
                        ) : (
                          <button onClick={() => reactivate.mutate(m.id)} className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            Kích hoạt lại
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-sm text-slate-400">Không có kết quả.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>

      <RenewDialog membership={renewTarget} onClose={() => setRenewTarget(null)} />
      <CancelDialog membership={cancelTarget} onClose={() => setCancelTarget(null)} />
    </div>
  );
}

export default function AdminSubscriptionsPage() {
  return (
    <Suspense fallback={<Loader />}>
      <SubscriptionsContent />
    </Suspense>
  );
}
