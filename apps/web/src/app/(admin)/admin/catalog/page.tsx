'use client';

import type { Chapter, Grade, TextbookSet, Topic, TopicGroup } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GripVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdminButton, AdminCard, AdminInput, PremiumTriToggle } from '@/components/shared/admin-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';

const cardCls = 'rounded-xl border border-slate-200 dark:border-slate-700';
const dialogCls =
  'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-[#1e293b] dark:text-slate-100';

function SimpleNamePrompt({
  open,
  onOpenChange,
  title,
  initialValue,
  showPremium,
  initialPremium,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  initialValue?: string;
  showPremium?: boolean;
  initialPremium?: boolean | null;
  onSubmit: (name: string, isPremiumDefault?: boolean | null) => void;
}) {
  const [value, setValue] = useState(initialValue ?? '');
  const [premium, setPremium] = useState<boolean | null>(initialPremium ?? null);

  // This Dialog is opened purely via the external `open` prop (no
  // DialogTrigger), so Radix never calls onOpenChange(true) itself — the
  // old reset-on-open logic lived inside that callback and simply never
  // ran, leaving `value`/`premium` frozen at whatever they were first
  // mounted with. Resync directly off the props instead: fires both when
  // the dialog opens fresh and if the target item changes while it's open.
  useEffect(() => {
    if (open) {
      setValue(initialValue ?? '');
      setPremium(initialPremium ?? null);
    }
  }, [open, initialValue, initialPremium]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={dialogCls}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <AdminInput
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Tên..."
          />
          {showPremium && (
            <PremiumTriToggle
              label="Gói mặc định (áp dụng cho bài học bên trong không set riêng)"
              value={premium}
              onChange={setPremium}
            />
          )}
          <AdminButton
            onClick={() => {
              if (!value.trim()) return;
              onSubmit(value.trim(), showPremium ? premium : undefined);
              onOpenChange(false);
            }}
          >
            Lưu
          </AdminButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Focused premium-only editor for the two containers (textbook set, topic
 * group) that don't otherwise have a rename/edit affordance in this UI. */
function PremiumOnlyDialog({
  open,
  onOpenChange,
  title,
  initialPremium,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  initialPremium: boolean | null;
  onSubmit: (isPremiumDefault: boolean | null) => void;
}) {
  const [premium, setPremium] = useState<boolean | null>(initialPremium);

  // Same externally-controlled-Dialog issue as SimpleNamePrompt — resync
  // directly off props rather than a Radix onOpenChange(true) that never fires.
  useEffect(() => {
    if (open) setPremium(initialPremium);
  }, [open, initialPremium]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={dialogCls}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <PremiumTriToggle
            label="Gói mặc định (áp dụng cho bài học bên trong không set riêng)"
            value={premium}
            onChange={setPremium}
          />
          <AdminButton
            onClick={() => {
              onSubmit(premium);
              onOpenChange(false);
            }}
          >
            Lưu
          </AdminButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ReorderableList<T extends { id: number; name: string | null; orderIndex: number | null }>({
  items,
  onReorder,
  onEdit,
  onDelete,
}: {
  items: T[];
  onReorder: (orderedIds: number[]) => Promise<unknown>;
  onEdit: (item: T) => void;
  onDelete: (item: T) => void;
}) {
  const [dragId, setDragId] = useState<number | null>(null);
  // Optimistic order shown immediately on drop, instead of waiting for the
  // PATCH round trip — without this the dropped item visibly snaps back to
  // its old spot until the list refetches. Cleared once the server's own
  // order (via `items`) catches up to what we already showed.
  const [localOrder, setLocalOrder] = useState<number[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // null sorts last, not first — a brand-new item's orderIndex is only ever
  // null for the instant before the create response lands.
  const serverSorted = [...items].sort(
    (a, b) => (a.orderIndex ?? Number.MAX_SAFE_INTEGER) - (b.orderIndex ?? Number.MAX_SAFE_INTEGER),
  );

  useEffect(() => {
    if (!localOrder) return;
    const serverIds = serverSorted.map((i) => i.id);
    if (serverIds.length === localOrder.length && serverIds.every((id, i) => id === localOrder[i])) {
      setLocalOrder(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const byId = new Map(items.map((item) => [item.id, item]));
  const sorted = localOrder
    ? localOrder.map((id) => byId.get(id)).filter((x): x is T => !!x)
    : serverSorted;

  async function handleDrop(targetId: number) {
    const draggedId = dragId;
    setDragId(null);
    if (draggedId === null || draggedId === targetId) return;

    // Filter the dragged item out, then reinsert it immediately before the
    // drop target — always relative to the SAME (post-removal) array, so
    // dragging up vs down behaves symmetrically instead of landing one slot
    // off depending on direction.
    const currentIds = sorted.map((s) => s.id);
    const without = currentIds.filter((id) => id !== draggedId);
    const targetIndex = without.indexOf(targetId);
    without.splice(targetIndex, 0, draggedId);

    setLocalOrder(without);
    setError(null);
    try {
      await onReorder(without);
    } catch {
      setError('Không lưu được thứ tự mới, vui lòng thử lại.');
      setLocalOrder(null);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
      {sorted.map((item) => (
        <div
          key={item.id}
          draggable
          onDragStart={() => setDragId(item.id)}
          onDragEnd={() => setDragId(null)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => handleDrop(item.id)}
          className={cn(
            cardCls,
            'flex items-center gap-2 bg-white px-3 py-2.5 dark:bg-slate-800/50',
            dragId === item.id && 'opacity-50',
          )}
        >
          <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-400" />
          <span className="flex-1 text-sm font-medium text-slate-700 dark:text-slate-200">
            {item.name ?? `#${item.id}`}
          </span>
          <button onClick={() => onEdit(item)} className="p-1 text-slate-400 hover:text-indigo-600">
            <Pencil className="h-4 w-4" />
          </button>
          <button onClick={() => onDelete(item)} className="p-1 text-slate-400 hover:text-red-500">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
      {sorted.length === 0 && (
        <p className="py-4 text-center text-sm text-slate-400">Chưa có mục nào.</p>
      )}
    </div>
  );
}

function SgkBranch() {
  const queryClient = useQueryClient();
  const [gradeId, setGradeId] = useState<number | null>(null);
  const [setId, setSetId] = useState<number | null>(null);
  const [gradeDialog, setGradeDialog] = useState(false);
  const [setDialog, setSetDialog] = useState(false);
  const [premiumSetDialog, setPremiumSetDialog] = useState<TextbookSet | null>(null);
  const [chapterDialog, setChapterDialog] = useState<{ mode: 'new' } | { mode: 'edit'; chapter: Chapter } | null>(
    null,
  );

  const grades = useQuery({ queryKey: ['lookups', 'grades'], queryFn: () => apiClient.get<Grade[]>('/grades') });
  const sets = useQuery({
    queryKey: ['lookups', 'textbook-sets', gradeId],
    queryFn: () => apiClient.get<TextbookSet[]>(`/textbook-sets?gradeId=${gradeId}`),
    enabled: gradeId !== null,
  });
  const chapters = useQuery({
    queryKey: ['lookups', 'chapters', setId],
    queryFn: () => apiClient.get<Chapter[]>(`/chapters?textbookSetId=${setId}`),
    enabled: setId !== null,
  });

  const createGrade = useMutation({
    mutationFn: (name: string) => apiClient.post('/grades', { name }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lookups', 'grades'] }),
    meta: { successMessage: 'Đã thêm khối lớp' },
  });
  const createSet = useMutation({
    mutationFn: (vars: { name: string; isPremiumDefault?: boolean | null }) =>
      apiClient.post('/textbook-sets', { name: vars.name, gradeId, isPremiumDefault: vars.isPremiumDefault }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lookups', 'textbook-sets', gradeId] }),
    meta: { successMessage: 'Đã thêm bộ sách' },
  });
  const updateSetPremium = useMutation({
    mutationFn: (vars: { id: number; isPremiumDefault: boolean | null }) =>
      apiClient.patch(`/textbook-sets/${vars.id}`, { isPremiumDefault: vars.isPremiumDefault }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lookups', 'textbook-sets', gradeId] }),
    meta: { successMessage: 'Đã lưu gói mặc định' },
  });
  const saveChapter = useMutation({
    mutationFn: (vars: { id?: number; name: string; isPremiumDefault?: boolean | null }) =>
      vars.id
        ? apiClient.patch(`/chapters/${vars.id}`, { name: vars.name, isPremiumDefault: vars.isPremiumDefault })
        : apiClient.post('/chapters', {
            name: vars.name,
            textbookSetId: setId,
            isPremiumDefault: vars.isPremiumDefault,
          }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lookups', 'chapters', setId] }),
    meta: { successMessage: 'Đã lưu chương' },
  });
  const deleteChapter = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/chapters/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lookups', 'chapters', setId] }),
    meta: { successMessage: 'Đã xóa chương' },
  });
  const reorderChapters = useMutation({
    mutationFn: (orderedIds: number[]) =>
      Promise.all(orderedIds.map((id, i) => apiClient.patch(`/chapters/${id}`, { orderIndex: i }))),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lookups', 'chapters', setId] }),
    meta: { successMessage: 'Đã lưu thứ tự chương' },
  });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <AdminCard className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">Khối lớp</h3>
          <button onClick={() => setGradeDialog(true)} className="text-indigo-600 dark:text-indigo-400">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-col gap-1">
          {grades.data?.map((g) => (
            <button
              key={g.id}
              onClick={() => {
                setGradeId(g.id);
                setSetId(null);
              }}
              className={cn(
                'rounded-lg px-3 py-2 text-left text-sm font-medium',
                gradeId === g.id
                  ? 'bg-indigo-600/10 font-bold text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800',
              )}
            >
              {g.name}
            </button>
          ))}
        </div>
      </AdminCard>

      <AdminCard className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">Bộ sách</h3>
          {gradeId && (
            <button onClick={() => setSetDialog(true)} className="text-indigo-600 dark:text-indigo-400">
              <Plus className="h-4 w-4" />
            </button>
          )}
        </div>
        {!gradeId && <p className="text-sm text-slate-400">Chọn khối lớp trước.</p>}
        <div className="flex flex-col gap-1">
          {sets.data?.map((s) => (
            <div key={s.id} className="flex items-center gap-1">
              <button
                onClick={() => setSetId(s.id)}
                className={cn(
                  'flex-1 rounded-lg px-3 py-2 text-left text-sm font-medium',
                  setId === s.id
                    ? 'bg-indigo-600/10 font-bold text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800',
                )}
              >
                {s.name}
              </button>
              <button
                onClick={() => setPremiumSetDialog(s)}
                title="Sửa gói mặc định"
                className="shrink-0 p-1.5 text-slate-400 hover:text-indigo-600"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </AdminCard>

      <AdminCard className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">Chương</h3>
          {setId && (
            <button
              onClick={() => setChapterDialog({ mode: 'new' })}
              className="text-indigo-600 dark:text-indigo-400"
            >
              <Plus className="h-4 w-4" />
            </button>
          )}
        </div>
        {!setId && <p className="text-sm text-slate-400">Chọn bộ sách trước.</p>}
        {setId && chapters.data && (
          <ReorderableList
            items={chapters.data}
            onReorder={(ids) => reorderChapters.mutateAsync(ids)}
            onEdit={(c) => setChapterDialog({ mode: 'edit', chapter: c })}
            onDelete={(c) => confirm(`Xóa chương "${c.name}"?`) && deleteChapter.mutate(c.id)}
          />
        )}
      </AdminCard>

      <SimpleNamePrompt
        open={gradeDialog}
        onOpenChange={setGradeDialog}
        title="Thêm khối lớp"
        onSubmit={(name) => createGrade.mutate(name)}
      />
      <SimpleNamePrompt
        open={setDialog}
        onOpenChange={setSetDialog}
        title="Thêm bộ sách"
        showPremium
        onSubmit={(name, isPremiumDefault) => createSet.mutate({ name, isPremiumDefault })}
      />
      <PremiumOnlyDialog
        open={!!premiumSetDialog}
        onOpenChange={(o) => !o && setPremiumSetDialog(null)}
        title={`Gói mặc định — ${premiumSetDialog?.name ?? ''}`}
        initialPremium={premiumSetDialog?.isPremiumDefault ?? null}
        onSubmit={(isPremiumDefault) =>
          premiumSetDialog && updateSetPremium.mutate({ id: premiumSetDialog.id, isPremiumDefault })
        }
      />
      <SimpleNamePrompt
        open={!!chapterDialog}
        onOpenChange={(o) => !o && setChapterDialog(null)}
        title={chapterDialog?.mode === 'edit' ? 'Sửa chương' : 'Thêm chương'}
        initialValue={chapterDialog?.mode === 'edit' ? (chapterDialog.chapter.name ?? '') : ''}
        showPremium
        initialPremium={chapterDialog?.mode === 'edit' ? chapterDialog.chapter.isPremiumDefault : null}
        onSubmit={(name, isPremiumDefault) =>
          saveChapter.mutate({
            id: chapterDialog?.mode === 'edit' ? chapterDialog.chapter.id : undefined,
            name,
            isPremiumDefault,
          })
        }
      />
    </div>
  );
}

function ChuyenDeBranch() {
  const queryClient = useQueryClient();
  const [groupId, setGroupId] = useState<number | null>(null);
  const [groupDialog, setGroupDialog] = useState(false);
  const [premiumGroupDialog, setPremiumGroupDialog] = useState<TopicGroup | null>(null);
  const [topicDialog, setTopicDialog] = useState<{ mode: 'new' } | { mode: 'edit'; topic: Topic } | null>(null);

  const groups = useQuery({
    queryKey: ['lookups', 'topic-groups'],
    queryFn: () => apiClient.get<TopicGroup[]>('/topic-groups'),
  });
  const topics = useQuery({
    queryKey: ['lookups', 'topics', groupId],
    queryFn: () => apiClient.get<Topic[]>(`/topics?topicGroupId=${groupId}`),
    enabled: groupId !== null,
  });

  const createGroup = useMutation({
    mutationFn: (vars: { name: string; isPremiumDefault?: boolean | null }) =>
      apiClient.post('/topic-groups', vars),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lookups', 'topic-groups'] }),
    meta: { successMessage: 'Đã thêm nhóm chuyên đề' },
  });
  const updateGroupPremium = useMutation({
    mutationFn: (vars: { id: number; isPremiumDefault: boolean | null }) =>
      apiClient.patch(`/topic-groups/${vars.id}`, { isPremiumDefault: vars.isPremiumDefault }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lookups', 'topic-groups'] }),
    meta: { successMessage: 'Đã lưu gói mặc định' },
  });
  const saveTopic = useMutation({
    mutationFn: (vars: { id?: number; name: string; isPremiumDefault?: boolean | null }) =>
      vars.id
        ? apiClient.patch(`/topics/${vars.id}`, { name: vars.name, isPremiumDefault: vars.isPremiumDefault })
        : apiClient.post('/topics', {
            name: vars.name,
            topicGroupId: groupId,
            isPremiumDefault: vars.isPremiumDefault,
          }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lookups', 'topics', groupId] }),
    meta: { successMessage: 'Đã lưu chủ đề' },
  });
  const deleteTopic = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/topics/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lookups', 'topics', groupId] }),
    meta: { successMessage: 'Đã xóa chủ đề' },
  });
  const reorderTopics = useMutation({
    mutationFn: (orderedIds: number[]) =>
      Promise.all(orderedIds.map((id, i) => apiClient.patch(`/topics/${id}`, { orderIndex: i }))),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lookups', 'topics', groupId] }),
    meta: { successMessage: 'Đã lưu thứ tự chủ đề' },
  });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <AdminCard className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">Nhóm chuyên đề</h3>
          <button onClick={() => setGroupDialog(true)} className="text-indigo-600 dark:text-indigo-400">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-col gap-1">
          {groups.data?.map((g) => (
            <div key={g.id} className="flex items-center gap-1">
              <button
                onClick={() => setGroupId(g.id)}
                className={cn(
                  'flex-1 rounded-lg px-3 py-2 text-left text-sm font-medium',
                  groupId === g.id
                    ? 'bg-indigo-600/10 font-bold text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800',
                )}
              >
                {g.name}
              </button>
              <button
                onClick={() => setPremiumGroupDialog(g)}
                title="Sửa gói mặc định"
                className="shrink-0 p-1.5 text-slate-400 hover:text-indigo-600"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </AdminCard>

      <AdminCard className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">Chủ đề</h3>
          {groupId && (
            <button
              onClick={() => setTopicDialog({ mode: 'new' })}
              className="text-indigo-600 dark:text-indigo-400"
            >
              <Plus className="h-4 w-4" />
            </button>
          )}
        </div>
        {!groupId && <p className="text-sm text-slate-400">Chọn nhóm chuyên đề trước.</p>}
        {groupId && topics.data && (
          <ReorderableList
            items={topics.data}
            onReorder={(ids) => reorderTopics.mutateAsync(ids)}
            onEdit={(t) => setTopicDialog({ mode: 'edit', topic: t })}
            onDelete={(t) => confirm(`Xóa chủ đề "${t.name}"?`) && deleteTopic.mutate(t.id)}
          />
        )}
      </AdminCard>

      <SimpleNamePrompt
        open={groupDialog}
        onOpenChange={setGroupDialog}
        title="Thêm nhóm chuyên đề"
        showPremium
        onSubmit={(name, isPremiumDefault) => createGroup.mutate({ name, isPremiumDefault })}
      />
      <PremiumOnlyDialog
        open={!!premiumGroupDialog}
        onOpenChange={(o) => !o && setPremiumGroupDialog(null)}
        title={`Gói mặc định — ${premiumGroupDialog?.name ?? ''}`}
        initialPremium={premiumGroupDialog?.isPremiumDefault ?? null}
        onSubmit={(isPremiumDefault) =>
          premiumGroupDialog && updateGroupPremium.mutate({ id: premiumGroupDialog.id, isPremiumDefault })
        }
      />
      <SimpleNamePrompt
        open={!!topicDialog}
        onOpenChange={(o) => !o && setTopicDialog(null)}
        title={topicDialog?.mode === 'edit' ? 'Sửa chủ đề' : 'Thêm chủ đề'}
        initialValue={topicDialog?.mode === 'edit' ? (topicDialog.topic.name ?? '') : ''}
        showPremium
        initialPremium={topicDialog?.mode === 'edit' ? topicDialog.topic.isPremiumDefault : null}
        onSubmit={(name, isPremiumDefault) =>
          saveTopic.mutate({
            id: topicDialog?.mode === 'edit' ? topicDialog.topic.id : undefined,
            name,
            isPremiumDefault,
          })
        }
      />
    </div>
  );
}

export default function AdminCatalogPage() {
  const [branch, setBranch] = useState<'sgk' | 'chuyen_de'>('sgk');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800 dark:text-white">Khung chương trình</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Cây SGK (Khối lớp → Bộ sách → Chương) và cây Chuyên đề (Nhóm chuyên đề → Chủ đề). Kéo-thả để đổi
          thứ tự chương/chủ đề.
        </p>
      </div>

      <div className="flex gap-6 border-b border-slate-200 dark:border-slate-700">
        {(['sgk', 'chuyen_de'] as const).map((b) => (
          <button
            key={b}
            onClick={() => setBranch(b)}
            className={cn(
              'border-b-2 pb-3 text-sm font-bold transition-colors',
              branch === b
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-slate-500 dark:text-slate-400',
            )}
          >
            {b === 'sgk' ? 'Sách giáo khoa (SGK)' : 'Chuyên đề'}
          </button>
        ))}
      </div>

      {branch === 'sgk' ? <SgkBranch /> : <ChuyenDeBranch />}
    </div>
  );
}
