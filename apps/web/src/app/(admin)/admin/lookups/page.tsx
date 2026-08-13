'use client';

import type { DifficultyLevel, ExamCategory, ProgramType, QuestionType } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AdminBadge, AdminButton, AdminCard, AdminInput, AdminSelect } from '@/components/shared/admin-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';

const dialogCls =
  'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-[#1e293b] dark:text-slate-100';

function DifficultyLevelsTab() {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<{ mode: 'new' } | { mode: 'edit'; item: DifficultyLevel } | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [orderIndex, setOrderIndex] = useState('');

  const levels = useQuery({
    queryKey: ['lookups', 'difficulty-levels'],
    queryFn: () => apiClient.get<DifficultyLevel[]>('/difficulty-levels'),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['lookups', 'difficulty-levels'] });
  const save = useMutation({
    mutationFn: () => {
      const payload = { name, orderIndex: orderIndex ? Number(orderIndex) : undefined };
      return dialog?.mode === 'edit'
        ? apiClient.patch(`/admin/difficulty-levels/${dialog.item.id}`, payload)
        : apiClient.post('/admin/difficulty-levels', { ...payload, code });
    },
    onSuccess: () => {
      invalidate();
      setDialog(null);
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/admin/difficulty-levels/${id}`),
    onSuccess: invalidate,
  });

  function openDialog(d: typeof dialog) {
    setDialog(d);
    setCode(d?.mode === 'edit' ? d.item.code : '');
    setName(d?.mode === 'edit' ? d.item.name : '');
    setOrderIndex(d?.mode === 'edit' ? String(d.item.orderIndex ?? '') : '');
  }

  return (
    <AdminCard className="max-w-xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800 dark:text-white">Mức độ câu hỏi</h3>
        <AdminButton size="sm" onClick={() => openDialog({ mode: 'new' })}>
          <Plus className="h-4 w-4" /> Thêm mức độ
        </AdminButton>
      </div>
      <div className="flex flex-col gap-2">
        {levels.data
          ?.slice()
          .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
          .map((lv) => (
            <div
              key={lv.id}
              className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700"
            >
              <div>
                <span className="text-sm font-bold text-slate-800 dark:text-white">{lv.name}</span>
                <span className="ml-2 font-mono text-xs text-slate-400">{lv.code}</span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => openDialog({ mode: 'edit', item: lv })} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-indigo-600 dark:hover:bg-slate-800">
                  <Pencil className="h-4 w-4" />
                </button>
                <button onClick={() => confirm(`Xóa mức độ "${lv.name}"?`) && remove.mutate(lv.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-red-500 dark:hover:bg-slate-800">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
      </div>

      <Dialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className={dialogCls}>
          <DialogHeader>
            <DialogTitle>{dialog?.mode === 'edit' ? 'Sửa mức độ' : 'Thêm mức độ'}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            {dialog?.mode !== 'edit' && (
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                  Code
                </label>
                <AdminInput value={code} onChange={(e) => setCode(e.target.value)} placeholder="vd: nhan_biet" />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                Tên hiển thị
              </label>
              <AdminInput value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                Thứ tự hiển thị
              </label>
              <AdminInput type="number" value={orderIndex} onChange={(e) => setOrderIndex(e.target.value)} />
            </div>
            <AdminButton onClick={() => save.mutate()} disabled={!name.trim() || (dialog?.mode !== 'edit' && !code.trim())}>
              Lưu
            </AdminButton>
          </div>
        </DialogContent>
      </Dialog>
    </AdminCard>
  );
}

function ExamCategoriesTab() {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<{ mode: 'new' } | { mode: 'edit'; item: ExamCategory } | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [scope, setScope] = useState<'class' | 'library'>('class');
  const [programTypeId, setProgramTypeId] = useState('');
  const [orderIndex, setOrderIndex] = useState('');

  const categories = useQuery({
    queryKey: ['admin', 'exam-categories'],
    queryFn: () => apiClient.get<ExamCategory[]>('/admin/exam-categories'),
  });
  const programTypes = useQuery({
    queryKey: ['lookups', 'program-types'],
    queryFn: () => apiClient.get<ProgramType[]>('/program-types'),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'exam-categories'] });
  const save = useMutation({
    mutationFn: () => {
      const payload = {
        name,
        scope,
        programTypeId: scope === 'library' && programTypeId ? Number(programTypeId) : undefined,
        orderIndex: orderIndex ? Number(orderIndex) : undefined,
      };
      return dialog?.mode === 'edit'
        ? apiClient.patch(`/admin/exam-categories/${dialog.item.id}`, payload)
        : apiClient.post('/admin/exam-categories', { ...payload, code });
    },
    onSuccess: () => {
      invalidate();
      setDialog(null);
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/admin/exam-categories/${id}`),
    onSuccess: invalidate,
  });

  function openDialog(d: typeof dialog) {
    setDialog(d);
    setCode(d?.mode === 'edit' ? d.item.code : '');
    setName(d?.mode === 'edit' ? d.item.name : '');
    setScope(d?.mode === 'edit' ? d.item.scope : 'class');
    setProgramTypeId(d?.mode === 'edit' && d.item.programTypeId ? String(d.item.programTypeId) : '');
    setOrderIndex(d?.mode === 'edit' ? String(d.item.orderIndex ?? '') : '');
  }

  return (
    <AdminCard className="max-w-xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800 dark:text-white">Loại đề thi</h3>
        <AdminButton size="sm" onClick={() => openDialog({ mode: 'new' })}>
          <Plus className="h-4 w-4" /> Thêm loại đề
        </AdminButton>
      </div>
      <div className="flex flex-col gap-2">
        {categories.data
          ?.slice()
          .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
          .map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-800 dark:text-white">{c.name}</span>
                <AdminBadge variant={c.scope === 'library' ? 'indigo' : 'muted'}>{c.scope}</AdminBadge>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => openDialog({ mode: 'edit', item: c })} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-indigo-600 dark:hover:bg-slate-800">
                  <Pencil className="h-4 w-4" />
                </button>
                <button onClick={() => confirm(`Xóa loại đề "${c.name}"?`) && remove.mutate(c.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-red-500 dark:hover:bg-slate-800">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
      </div>

      <Dialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className={dialogCls}>
          <DialogHeader>
            <DialogTitle>{dialog?.mode === 'edit' ? 'Sửa loại đề' : 'Thêm loại đề'}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            {dialog?.mode !== 'edit' && (
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Code</label>
                <AdminInput value={code} onChange={(e) => setCode(e.target.value)} placeholder="vd: de_tham_khao" />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Tên hiển thị</label>
              <AdminInput value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Phạm vi</label>
              <AdminSelect value={scope} onChange={(e) => setScope(e.target.value as 'class' | 'library')}>
                <option value="class">class (đề lớp học, giáo viên tạo)</option>
                <option value="library">library (kho đề hệ thống, chỉ admin)</option>
              </AdminSelect>
            </div>
            {scope === 'library' && (
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                  Chương trình học (tùy chọn)
                </label>
                <AdminSelect value={programTypeId} onChange={(e) => setProgramTypeId(e.target.value)}>
                  <option value="">— Không gắn —</option>
                  {programTypes.data?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </AdminSelect>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Thứ tự hiển thị</label>
              <AdminInput type="number" value={orderIndex} onChange={(e) => setOrderIndex(e.target.value)} />
            </div>
            <AdminButton onClick={() => save.mutate()} disabled={!name.trim() || (dialog?.mode !== 'edit' && !code.trim())}>
              Lưu
            </AdminButton>
          </div>
        </DialogContent>
      </Dialog>
    </AdminCard>
  );
}

function QuestionTypesTab() {
  const types = useQuery({
    queryKey: ['lookups', 'question-types'],
    queryFn: () => apiClient.get<QuestionType[]>('/question-types'),
  });

  return (
    <AdminCard className="max-w-xl p-5">
      <div className="mb-4">
        <h3 className="text-sm font-bold text-slate-800 dark:text-white">Loại câu hỏi</h3>
        <p className="mt-1 text-xs text-slate-400">
          Chỉ xem — requires_manual_grading gắn logic chấm bài trong code, không sửa qua UI.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        {types.data?.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700"
          >
            <div>
              <span className="text-sm font-bold text-slate-800 dark:text-white">{t.name}</span>
              <span className="ml-2 font-mono text-xs text-slate-400">{t.code}</span>
            </div>
            {t.requiresManualGrading && <AdminBadge variant="warning">Chấm tay</AdminBadge>}
          </div>
        ))}
      </div>
    </AdminCard>
  );
}

export default function AdminLookupsPage() {
  const [tab, setTab] = useState<'difficulty' | 'exam-category' | 'question-type'>('difficulty');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800 dark:text-white">Danh mục</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Mức độ câu hỏi, loại đề thi, loại câu hỏi — các bảng lookup Admin tự quản lý.
        </p>
      </div>

      <div className="flex gap-6 border-b border-slate-200 dark:border-slate-700">
        {(
          [
            { key: 'difficulty', label: 'Mức độ câu hỏi' },
            { key: 'exam-category', label: 'Loại đề thi' },
            { key: 'question-type', label: 'Loại câu hỏi' },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'border-b-2 pb-3 text-sm font-bold transition-colors',
              tab === t.key
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-slate-500 dark:text-slate-400',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'difficulty' && <DifficultyLevelsTab />}
      {tab === 'exam-category' && <ExamCategoriesTab />}
      {tab === 'question-type' && <QuestionTypesTab />}
    </div>
  );
}
