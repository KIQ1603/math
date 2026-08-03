'use client';

import type { AdminActionLog, AdminPayment, PaginatedResult } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AdminBadge, AdminButton, AdminCard, AdminInput, AdminSelect, AdminTextarea } from '@/components/shared/admin-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiClient } from '@/lib/api-client';

const dialogCls =
  'max-w-lg border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-[#1e293b] dark:text-slate-100 max-h-[85vh] overflow-y-auto';

const STATUS_LABEL: Record<string, { label: string; variant: 'success' | 'warning' | 'destructive' | 'muted' }> = {
  pending: { label: 'Đang xử lý', variant: 'warning' },
  completed: { label: 'Thành công', variant: 'success' },
  failed: { label: 'Thất bại', variant: 'destructive' },
  refunded: { label: 'Đã hoàn tiền', variant: 'muted' },
};

function DetailDialog({ paymentId, onClose }: { paymentId: number | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [newStatus, setNewStatus] = useState('pending');
  const [note, setNote] = useState('');

  const detail = useQuery({
    queryKey: ['admin', 'payments', paymentId, 'detail'],
    queryFn: () => apiClient.get<{ payment: AdminPayment; logs: AdminActionLog[] }>(`/payments/${paymentId}`),
    enabled: paymentId !== null,
  });

  // Default the reconcile dropdown to the payment's actual current status,
  // not always 'pending' — otherwise submitting without touching the select
  // silently no-ops (or worse, reverts an already-completed payment).
  useEffect(() => {
    if (detail.data?.payment.status) setNewStatus(detail.data.payment.status);
  }, [detail.data?.payment.status]);

  const reconcile = useMutation({
    mutationFn: () => apiClient.patch(`/payments/${paymentId}/reconcile`, { status: newStatus, note }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'payments'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'payments', paymentId, 'detail'] });
      setNote('');
    },
  });

  const p = detail.data?.payment;

  return (
    <Dialog open={paymentId !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={dialogCls}>
        <DialogHeader>
          <DialogTitle>Chi tiết giao dịch</DialogTitle>
        </DialogHeader>
        {p && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-800/50">
              <div><p className="text-[10px] font-bold uppercase text-slate-400">Mã GD nội bộ</p><p className="font-mono font-bold text-slate-800 dark:text-white">#{p.id}</p></div>
              <div><p className="text-[10px] font-bold uppercase text-slate-400">Mã cổng thanh toán</p><p className="font-mono font-bold text-slate-800 dark:text-white">{p.providerTransactionId ?? '—'}</p></div>
              <div><p className="text-[10px] font-bold uppercase text-slate-400">Khách hàng</p><p className="font-bold text-slate-800 dark:text-white">{p.user.fullName ?? p.user.email}</p></div>
              <div><p className="text-[10px] font-bold uppercase text-slate-400">Phương thức</p><p className="font-bold text-slate-800 dark:text-white">{p.paymentMethod.name}</p></div>
              <div><p className="text-[10px] font-bold uppercase text-slate-400">Số tiền gốc</p><p className="font-mono font-bold text-slate-800 dark:text-white">{Number(p.amount).toLocaleString('vi-VN')}đ</p></div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Mã giảm giá đã dùng</p>
                {p.coupon ? (
                  <p className="font-bold"><span className="font-mono text-indigo-600 dark:text-indigo-400">{p.coupon.code}</span> <span className="text-xs font-normal text-slate-500">(-{Number(p.discountAmount).toLocaleString('vi-VN')}đ)</span></p>
                ) : (
                  <p className="text-slate-400">Không dùng mã</p>
                )}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 dark:border-slate-700">
              <h4 className="mb-1 text-sm font-bold text-slate-800 dark:text-white">Đối soát thủ công</h4>
              <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
                Dùng khi webhook cổng thanh toán lỗi — đổi trạng thái tay, bắt buộc ghi chú (lưu log ai thao tác).
              </p>
              <div className="mb-3 grid grid-cols-2 gap-3">
                <AdminSelect value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                  <option value="pending">Đang xử lý</option>
                  <option value="completed">Thành công</option>
                  <option value="failed">Thất bại</option>
                  <option value="refunded">Đã hoàn tiền</option>
                </AdminSelect>
                <AdminButton onClick={() => reconcile.mutate()} disabled={!note.trim() || reconcile.isPending}>
                  Cập nhật trạng thái
                </AdminButton>
              </div>
              <AdminTextarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú bắt buộc — VD: Đã xác nhận chuyển khoản qua sao kê ngân hàng" />
              <div className="mt-3">
                <p className="mb-1.5 text-[10px] font-bold uppercase text-slate-400">Lịch sử đối soát</p>
                <div className="flex max-h-32 flex-col gap-1.5 overflow-y-auto text-xs text-slate-600 dark:text-slate-300">
                  {detail.data?.logs.length === 0 && <p className="italic text-slate-400">Chưa có lịch sử đối soát.</p>}
                  {detail.data?.logs.map((l) => (
                    <p key={l.id}>
                      {new Date(l.createdAt).toLocaleString('vi-VN')} - {l.admin.fullName ?? l.admin.email}: {l.note}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function AdminPaymentsPageInner() {
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<number | null>(null);

  const payments = useQuery({
    queryKey: ['admin', 'payments', { status, page }],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (status !== 'all') qs.set('status', status);
      qs.set('page', String(page));
      qs.set('limit', '10');
      return apiClient.get<PaginatedResult<AdminPayment>>(`/payments?${qs.toString()}`);
    },
  });

  const filtered = (payments.data?.data ?? []).filter((p) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      String(p.id).includes(q) ||
      p.user.fullName?.toLowerCase().includes(q) ||
      p.user.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800 dark:text-white">Giao dịch (payments)</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Tra cứu, xem chi tiết mã giao dịch cổng thanh toán, mã giảm giá đã áp dụng và đối soát thủ công khi webhook lỗi.
        </p>
      </div>

      <AdminCard className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <AdminInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tra cứu mã GD, khách hàng..." className="flex-1" />
        <AdminSelect
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="lg:w-56"
        >
          <option value="all">Mọi trạng thái</option>
          <option value="pending">Đang xử lý</option>
          <option value="completed">Thành công</option>
          <option value="failed">Thất bại</option>
          <option value="refunded">Đã hoàn tiền</option>
        </AdminSelect>
      </AdminCard>

      <AdminCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
                <th className="p-4 font-bold">Mã GD</th>
                <th className="p-4 font-bold">Khách hàng</th>
                <th className="p-4 font-bold">Nội dung</th>
                <th className="p-4 text-right font-bold">Số tiền</th>
                <th className="p-4 text-center font-bold">Trạng thái</th>
                <th className="p-4 font-bold">Thời gian</th>
                <th className="p-4 text-right font-bold">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filtered.map((p) => {
                const statusInfo = STATUS_LABEL[p.status] ?? STATUS_LABEL.pending;
                return (
                  <tr key={p.id}>
                    <td className="p-4 font-mono text-xs text-slate-500 dark:text-slate-400">#{p.id}</td>
                    <td className="p-4">
                      <p className="font-bold text-slate-800 dark:text-white">{p.user.fullName ?? '—'}</p>
                      <p className="text-xs text-slate-500">{p.user.email}</p>
                    </td>
                    <td className="p-4">
                      <p className="font-medium text-indigo-600 dark:text-indigo-400">Mua gói thành viên</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {p.paymentMethod.name}
                        {p.coupon ? ` · Mã: ${p.coupon.code}` : ''}
                      </p>
                    </td>
                    <td className="p-4 text-right font-mono font-black text-slate-800 dark:text-white">{Number(p.amount).toLocaleString('vi-VN')}đ</td>
                    <td className="p-4 text-center"><AdminBadge variant={statusInfo.variant}>{statusInfo.label}</AdminBadge></td>
                    <td className="p-4 font-mono text-xs text-slate-500 dark:text-slate-400">{new Date(p.createdAt).toLocaleString('vi-VN')}</td>
                    <td className="p-4 text-right">
                      <button onClick={() => setDetailId(p.id)} className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                        Chi tiết
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-sm text-slate-400">Không có giao dịch phù hợp.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {payments.data && payments.data.meta.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 p-4 dark:border-slate-700">
            <span className="text-sm text-slate-500 dark:text-slate-400">
              Trang {payments.data.meta.page}/{payments.data.meta.totalPages}
            </span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold disabled:opacity-50 dark:border-slate-600">
                Trước
              </button>
              <button disabled={page >= payments.data.meta.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold disabled:opacity-50 dark:border-slate-600">
                Sau
              </button>
            </div>
          </div>
        )}
      </AdminCard>

      <DetailDialog paymentId={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}

export default function AdminPaymentsPage() {
  return (
    <Suspense fallback={null}>
      <AdminPaymentsPageInner />
    </Suspense>
  );
}
