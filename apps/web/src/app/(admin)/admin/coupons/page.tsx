'use client';

import type { Coupon, MembershipPlan } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { AdminBadge, AdminButton, AdminCard, AdminInput, AdminSelect } from '@/components/shared/admin-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiClient } from '@/lib/api-client';

const dialogCls =
  'max-w-lg border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-[#1e293b] dark:text-slate-100 max-h-[85vh] overflow-y-auto';

function fmtValidity(c: Coupon) {
  if (!c.validFrom && !c.validTo) return 'Không thời hạn';
  const f = c.validFrom ? new Date(c.validFrom).toLocaleDateString('vi-VN') : '...';
  const t = c.validTo ? new Date(c.validTo).toLocaleDateString('vi-VN') : '...';
  return `${f} → ${t}`;
}

function CouponDialog({
  open,
  onOpenChange,
  editing,
  plans,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing: Coupon | null;
  plans: MembershipPlan[];
}) {
  const queryClient = useQueryClient();
  const [code, setCode] = useState(editing?.code ?? '');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed_amount'>(editing?.discountType ?? 'percent');
  const [discountValue, setDiscountValue] = useState(editing ? String(editing.discountValue) : '');
  const [applyScope, setApplyScope] = useState<'all' | 'one'>(editing?.applicablePlanId ? 'one' : 'all');
  const [planId, setPlanId] = useState(editing?.applicablePlanId ? String(editing.applicablePlanId) : '');
  const [maxUses, setMaxUses] = useState(editing?.maxUses ? String(editing.maxUses) : '');
  const [validFrom, setValidFrom] = useState(editing?.validFrom ? editing.validFrom.slice(0, 10) : '');
  const [validTo, setValidTo] = useState(editing?.validTo ? editing.validTo.slice(0, 10) : '');

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        discountType,
        discountValue: Number(discountValue),
        applicablePlanId: applyScope === 'one' && planId ? Number(planId) : null,
        maxUses: maxUses ? Number(maxUses) : null,
        validFrom: validFrom || null,
        validTo: validTo || null,
      };
      return editing
        ? apiClient.patch(`/admin/coupons/${editing.id}`, payload)
        : apiClient.post('/admin/coupons', { ...payload, code });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] });
      onOpenChange(false);
    },
  });

  function generateRandomCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let out = 'MATH';
    for (let i = 0; i < 6; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
    setCode(out);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={dialogCls}>
        <DialogHeader>
          <DialogTitle>{editing ? 'Sửa mã giảm giá' : 'Tạo mã giảm giá mới'}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Mã Code</label>
            <div className="flex gap-2">
              <AdminInput
                disabled={!!editing}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="font-mono font-bold"
              />
              {!editing && (
                <AdminButton type="button" variant="outline" onClick={generateRandomCode}>
                  Tạo ngẫu nhiên
                </AdminButton>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Loại giảm</label>
              <AdminSelect value={discountType} onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed_amount')}>
                <option value="percent">Phần trăm (%)</option>
                <option value="fixed_amount">Số tiền cố định (VNĐ)</option>
              </AdminSelect>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Giá trị</label>
              <AdminInput type="number" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Áp dụng cho</label>
            <div className="mb-2 flex gap-4 text-sm font-medium">
              <label className="flex items-center gap-1.5">
                <input type="radio" checked={applyScope === 'all'} onChange={() => setApplyScope('all')} /> Tất cả các gói
              </label>
              <label className="flex items-center gap-1.5">
                <input type="radio" checked={applyScope === 'one'} onChange={() => setApplyScope('one')} /> Chỉ 1 gói cụ thể
              </label>
            </div>
            <AdminSelect disabled={applyScope !== 'one'} value={planId} onChange={(e) => setPlanId(e.target.value)}>
              <option value="">Chọn gói...</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </AdminSelect>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
              Tổng số lượt sử dụng
            </label>
            <AdminInput type="number" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="Bỏ trống = không giới hạn" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Ngày bắt đầu</label>
              <AdminInput type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Ngày hết hạn</label>
              <AdminInput type="date" value={validTo} onChange={(e) => setValidTo(e.target.value)} />
            </div>
          </div>
          {editing && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              used_count hiện tại: <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{editing.usedCount}</span>{' '}
              (chỉ hệ thống mới tăng số này khi thanh toán thành công, không sửa tay được)
            </p>
          )}
          <AdminButton onClick={() => save.mutate()} disabled={!code.trim() || !discountValue}>
            Lưu mã giảm giá
          </AdminButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminCouponsPage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);

  const coupons = useQuery({ queryKey: ['admin', 'coupons'], queryFn: () => apiClient.get<Coupon[]>('/admin/coupons') });
  const plans = useQuery({ queryKey: ['membership-plans', 'all'], queryFn: () => apiClient.get<MembershipPlan[]>('/membership-plans/all') });
  const planById = new Map((plans.data ?? []).map((p) => [p.id, p]));

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/admin/coupons/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] }),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-xl font-bold text-slate-800 dark:text-white">Mã giảm giá (coupons)</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            used_count tự tăng sau khi thanh toán thành công — không sửa tay được.
          </p>
        </div>
        <AdminButton
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
        >
          <Plus className="h-4 w-4" /> Tạo mã giảm giá
        </AdminButton>
      </div>

      <AdminCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
                <th className="p-4 font-bold">Mã Code</th>
                <th className="p-4 font-bold">Mức giảm</th>
                <th className="p-4 font-bold">Áp dụng cho</th>
                <th className="p-4 text-center font-bold">Đã dùng / Giới hạn</th>
                <th className="p-4 font-bold">Thời hạn</th>
                <th className="p-4 text-center font-bold">Trạng thái</th>
                <th className="p-4 text-right font-bold">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {coupons.data?.map((c) => (
                <tr key={c.id}>
                  <td className="p-4">
                    <span className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-xs font-bold text-indigo-600 dark:border-indigo-500/30 dark:bg-indigo-500/20 dark:text-indigo-400">
                      {c.code}
                    </span>
                  </td>
                  <td className="p-4 font-bold text-emerald-600 dark:text-emerald-400">
                    {c.discountType === 'percent' ? `Giảm ${c.discountValue}%` : `Giảm ${Number(c.discountValue).toLocaleString('vi-VN')}đ`}
                  </td>
                  <td className="p-4">
                    {c.applicablePlanId ? (
                      <AdminBadge variant="indigo">{planById.get(c.applicablePlanId)?.name ?? `#${c.applicablePlanId}`}</AdminBadge>
                    ) : (
                      <AdminBadge variant="muted">Tất cả các gói</AdminBadge>
                    )}
                  </td>
                  <td className="p-4 text-center font-mono">
                    <span className="font-bold text-slate-800 dark:text-white">{c.usedCount}</span>
                    <span className="text-slate-400"> / {c.maxUses ?? '∞'}</span>
                  </td>
                  <td className="p-4 text-xs text-slate-600 dark:text-slate-300">{fmtValidity(c)}</td>
                  <td className="p-4 text-center">
                    <AdminBadge variant={c.isActive ? 'success' : 'muted'}>{c.isActive ? 'Đang chạy' : 'Tắt'}</AdminBadge>
                  </td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => {
                        setEditing(c);
                        setDialogOpen(true);
                      }}
                      className="mr-3 text-xs font-bold text-indigo-600 dark:text-indigo-400"
                    >
                      Sửa
                    </button>
                    <button
                      onClick={() => confirm(`Xóa mã "${c.code}"?`) && deleteMutation.mutate(c.id)}
                      className="text-xs font-bold text-red-500"
                    >
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
              {coupons.data?.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-sm text-slate-400">Chưa có mã giảm giá nào.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>

      <CouponDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} plans={plans.data ?? []} />
    </div>
  );
}
