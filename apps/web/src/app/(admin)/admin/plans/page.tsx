'use client';

import type { MembershipPlan } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AdminBadge, AdminButton, AdminCard, AdminInput } from '@/components/shared/admin-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';

const dialogCls =
  'max-w-lg border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-[#1e293b] dark:text-slate-100 max-h-[85vh] overflow-y-auto';

function PlanCard({ plan, onEdit }: { plan: MembershipPlan; onEdit: () => void }) {
  const queryClient = useQueryClient();
  const toggleActive = useMutation({
    mutationFn: () => apiClient.patch(`/membership-plans/${plan.id}`, { isActive: !plan.isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['membership-plans', 'all'] }),
  });
  const features = plan.features ? Object.entries(plan.features) : [];

  return (
    <AdminCard className="flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-white">{plan.name}</h3>
          <p className="font-mono text-xs text-slate-400">{plan.code}</p>
        </div>
        <AdminBadge variant={plan.isActive ? 'success' : 'muted'}>{plan.isActive ? 'Đang bán' : 'Đã tắt'}</AdminBadge>
      </div>
      <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
        {Number(plan.price).toLocaleString('vi-VN')}đ
        <span className="ml-1 text-sm font-medium text-slate-400">/ {plan.durationDays} ngày</span>
      </p>
      {features.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
          {features.map(([key, value]) => (
            <li key={key}>• {String(value) === 'true' ? key : `${key}: ${String(value)}`}</li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex gap-2">
        <AdminButton size="sm" variant="outline" onClick={onEdit}>
          <Pencil className="h-3.5 w-3.5" /> Sửa
        </AdminButton>
        <AdminButton size="sm" variant="outline" onClick={() => toggleActive.mutate()}>
          {plan.isActive ? 'Tắt bán' : 'Bật bán'}
        </AdminButton>
      </div>
    </AdminCard>
  );
}

function PlanDialog({
  open,
  onOpenChange,
  editing,
  targetRole,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing: MembershipPlan | null;
  targetRole: 'student' | 'teacher';
}) {
  const queryClient = useQueryClient();
  const [code, setCode] = useState(editing?.code ?? '');
  const [name, setName] = useState(editing?.name ?? '');
  const [price, setPrice] = useState(editing ? String(editing.price) : '');
  const [durationDays, setDurationDays] = useState(editing ? String(editing.durationDays) : '30');
  const [featureRows, setFeatureRows] = useState<string[]>(
    editing?.features ? Object.keys(editing.features) : [''],
  );

  const save = useMutation({
    mutationFn: () => {
      const features = Object.fromEntries(featureRows.filter((f) => f.trim()).map((f) => [f.trim(), true]));
      const payload = { name, price: Number(price), durationDays: Number(durationDays), features };
      return editing
        ? apiClient.patch(`/membership-plans/${editing.id}`, payload)
        : apiClient.post('/membership-plans', { ...payload, code, targetRole });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['membership-plans', 'all'] });
      onOpenChange(false);
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={dialogCls}>
        <DialogHeader>
          <DialogTitle>{editing ? 'Sửa gói thành viên' : 'Tạo gói thành viên mới'}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
              Đối tượng áp dụng
            </label>
            <AdminInput disabled value={targetRole === 'student' ? 'Học sinh' : 'Giáo viên'} />
          </div>
          {!editing && (
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Code</label>
              <AdminInput value={code} onChange={(e) => setCode(e.target.value)} placeholder="vd: premium_student_6m" />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Tên gói</label>
            <AdminInput value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Giá (VNĐ)</label>
              <AdminInput type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Thời hạn (ngày)</label>
              <AdminInput type="number" value={durationDays} onChange={(e) => setDurationDays(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Quyền lợi</label>
            <div className="flex flex-col gap-2">
              {featureRows.map((f, i) => (
                <AdminInput
                  key={i}
                  value={f}
                  onChange={(e) => setFeatureRows((prev) => prev.map((p, pi) => (pi === i ? e.target.value : p)))}
                  placeholder="VD: Truy cập kho đề thi hệ thống"
                />
              ))}
              <button
                type="button"
                onClick={() => setFeatureRows((prev) => [...prev, ''])}
                className="flex w-fit items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400"
              >
                <Plus className="h-3.5 w-3.5" /> Thêm quyền lợi
              </button>
            </div>
          </div>
          <AdminButton onClick={() => save.mutate()} disabled={!name.trim() || !price || (!editing && !code.trim())}>
            Lưu
          </AdminButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminPlansPage() {
  const [tab, setTab] = useState<'student' | 'teacher'>('student');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MembershipPlan | null>(null);

  const plans = useQuery({
    queryKey: ['membership-plans', 'all'],
    queryFn: () => apiClient.get<MembershipPlan[]>('/membership-plans/all'),
  });
  const filtered = plans.data?.filter((p) => p.targetRole === tab || p.targetRole === 'both') ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-xl font-bold text-slate-800 dark:text-white">Gói thành viên</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">CRUD membership_plans, bật/tắt bán.</p>
        </div>
        <AdminButton
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
        >
          <Plus className="h-4 w-4" /> Tạo gói mới
        </AdminButton>
      </div>

      <div className="flex gap-6 border-b border-slate-200 dark:border-slate-700">
        {(['student', 'teacher'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              'border-b-2 pb-3 text-sm font-bold transition-colors',
              tab === t ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400' : 'border-transparent text-slate-500 dark:text-slate-400',
            )}
          >
            {t === 'student' ? 'Học sinh' : 'Giáo viên'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((p) => (
          <PlanCard
            key={p.id}
            plan={p}
            onEdit={() => {
              setEditing(p);
              setDialogOpen(true);
            }}
          />
        ))}
        {filtered.length === 0 && <p className="text-sm text-slate-400">Chưa có gói nào cho đối tượng này.</p>}
      </div>

      <PlanDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} targetRole={tab} />
    </div>
  );
}
