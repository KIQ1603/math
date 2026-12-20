'use client';

import type { Chapter, Grade, LessonSummary, TextbookSet, Topic, TopicGroup } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, GripVertical, Plus, Trash2 } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AdminBadge, AdminButton, AdminCard, AdminSelect, PremiumBadge } from '@/components/shared/admin-ui';
import { ApiError, apiClient } from '@/lib/api-client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useUrlStateFallback } from '@/lib/use-url-state-fallback';
import { cn } from '@/lib/utils';
import { dialogCls, LessonEditor, type Tab } from './lesson-editor';
import { Loader } from '@/components/ui/loader';

function LessonRow({
  lesson,
  onEdit,
  onDelete,
}: {
  lesson: LessonSummary;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const router = useRouter();
  return (
    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 transition-colors hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800/50">
      <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-400" />
      <button onClick={onEdit} className="flex min-w-0 flex-1 items-center justify-between gap-3 py-1 text-left">
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-800 dark:text-white">
          {lesson.title}
        </span>
        <PremiumBadge value={lesson.isPremiumDefault} />
        <AdminBadge variant={lesson.status === 'published' ? 'success' : 'muted'}>
          {lesson.status === 'published' ? 'Đã công bố' : 'Nháp'}
        </AdminBadge>
      </button>
      <button
        onClick={() => router.push(`/admin/lessons/${lesson.id}`)}
        title="Xem chi tiết"
        className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-500/10"
      >
        <ExternalLink className="h-4 w-4" />
      </button>
      <button
        onClick={onDelete}
        title="Xóa bài học"
        className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function LessonEditModal({
  lesson,
  parent,
  onClose,
}: {
  lesson: LessonSummary | { isNew: true };
  parent: Tab;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={dialogCls}>
        <DialogHeader>
          <DialogTitle>{'isNew' in lesson ? 'Thêm bài học' : 'Chỉnh sửa bài học'}</DialogTitle>
        </DialogHeader>
        <LessonEditor lesson={lesson} parent={parent} onSaved={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function LessonsForParent({ parent }: { parent: Tab }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<LessonSummary | { isNew: true } | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [localOrder, setLocalOrder] = useState<number[] | null>(null);
  const [reorderError, setReorderError] = useState<string | null>(null);
  const listKey = ['lessons', 'by-parent', parent.kind, parent.id];

  const lessons = useQuery({
    queryKey: listKey,
    queryFn: () =>
      apiClient.get<{ data: LessonSummary[]; meta: { total: number } }>(
        `/lessons?parentType=${parent.kind}&parentId=${parent.id}&limit=100`,
      ),
  });

  const reorder = useMutation({
    mutationFn: (orderedIds: number[]) =>
      Promise.all(orderedIds.map((id, i) => apiClient.patch(`/lessons/${id}`, { orderIndex: i }))),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listKey }),
    meta: { successMessage: 'Đã lưu thứ tự bài học' },
  });
  const deleteLesson = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/lessons/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listKey }),
    onError: (err) => setReorderError(err instanceof ApiError ? err.message : 'Không xóa được bài học'),
    meta: { successMessage: 'Đã xóa bài học' },
  });
  const bulkStatus = useMutation({
    mutationFn: (status: 'draft' | 'published') =>
      apiClient.patch('/lessons/bulk-status', { parentType: parent.kind, parentIds: [parent.id], status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listKey }),
    meta: { successMessage: 'Đã cập nhật trạng thái công bố cho cả chương' },
  });

  const serverSorted = [...(lessons.data?.data ?? [])].sort(
    (a, b) => (a.orderIndex ?? Number.MAX_SAFE_INTEGER) - (b.orderIndex ?? Number.MAX_SAFE_INTEGER),
  );

  useEffect(() => {
    if (!localOrder) return;
    const serverIds = serverSorted.map((l) => l.id);
    if (serverIds.length === localOrder.length && serverIds.every((id, i) => id === localOrder[i])) {
      setLocalOrder(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessons.data]);

  const byId = new Map(serverSorted.map((l) => [l.id, l]));
  const sorted = localOrder ? localOrder.map((id) => byId.get(id)).filter((x): x is LessonSummary => !!x) : serverSorted;

  async function handleDrop(targetId: number) {
    const draggedId = dragId;
    setDragId(null);
    if (draggedId === null || draggedId === targetId) return;

    const currentIds = sorted.map((l) => l.id);
    const without = currentIds.filter((id) => id !== draggedId);
    const targetIndex = without.indexOf(targetId);
    without.splice(targetIndex, 0, draggedId);

    setLocalOrder(without);
    setReorderError(null);
    try {
      await reorder.mutateAsync(without);
    } catch {
      setReorderError('Không lưu được thứ tự mới, vui lòng thử lại.');
      setLocalOrder(null);
    }
  }

  return (
    <AdminCard className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-800 dark:text-white">{parent.label}</h3>
        <div className="flex flex-wrap items-center gap-2">
          {sorted.length > 0 && (
            <>
              <button
                onClick={() => {
                  if (confirm(`Công bố tất cả ${sorted.length} bài học trong "${parent.label}"?`)) {
                    bulkStatus.mutate('published');
                  }
                }}
                disabled={bulkStatus.isPending}
                className="text-xs font-bold text-emerald-600 hover:underline disabled:opacity-50 dark:text-emerald-400"
              >
                Công bố cả chương
              </button>
              <button
                onClick={() => {
                  if (confirm(`Chuyển tất cả ${sorted.length} bài học trong "${parent.label}" về nháp?`)) {
                    bulkStatus.mutate('draft');
                  }
                }}
                disabled={bulkStatus.isPending}
                className="text-xs font-bold text-slate-500 hover:underline disabled:opacity-50 dark:text-slate-400"
              >
                Về nháp cả chương
              </button>
            </>
          )}
          <AdminButton size="sm" variant="outline" onClick={() => setEditing({ isNew: true })}>
            <Plus className="h-4 w-4" /> Thêm bài học
          </AdminButton>
        </div>
      </div>
      {reorderError && <p className="mb-2 text-xs font-medium text-red-600">{reorderError}</p>}
      <div className="flex flex-col gap-2">
        {sorted.map((l) => (
          <div
            key={l.id}
            draggable
            onDragStart={() => setDragId(l.id)}
            onDragEnd={() => setDragId(null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDrop(l.id)}
            className={cn(dragId === l.id && 'opacity-50')}
          >
            <LessonRow
              lesson={l}
              onEdit={() => setEditing(l)}
              onDelete={() => {
                if (confirm(`Xóa bài học "${l.title}"? Toàn bộ nội dung (video, lý thuyết, bài luyện tập) bên trong sẽ bị xóa theo.`)) {
                  deleteLesson.mutate(l.id);
                }
              }}
            />
          </div>
        ))}
        {sorted.length === 0 && (
          <p className="py-3 text-center text-sm text-slate-400">Chưa có bài học nào trong mục này.</p>
        )}
      </div>
      {editing && <LessonEditModal lesson={editing} parent={parent} onClose={() => setEditing(null)} />}
    </AdminCard>
  );
}

/** A "program" tab is a textbook-set (SGK branch) or a topic-group (Chuyên đề
 * branch) — a CONTAINER of chapters/topics. Not to be confused with `Tab`
 * above, which is a single chapter/topic and doubles as a lesson's parent. */
type ProgramTab =
  | { kind: 'textbookSet'; id: number; label: string }
  | { kind: 'topicGroup'; id: number; label: string };

/** Bulk publish/draft across EVERY chapter/topic of the currently selected
 * chương trình at once — one level up from the per-chapter buttons in
 * LessonsForParent, for when the whole SGK/chuyên đề is ready (or needs
 * pulling back) in one shot instead of chương by chương. */
function BulkPublishProgramButton({
  parentType,
  parentIds,
  programLabel,
}: {
  parentType: 'chapter' | 'topic';
  parentIds: number[];
  programLabel: string;
}) {
  const queryClient = useQueryClient();
  const bulkStatus = useMutation({
    mutationFn: (status: 'draft' | 'published') =>
      apiClient.patch('/lessons/bulk-status', { parentType, parentIds, status }),
    // Prefix-invalidates every chapter/topic's own lesson-list query at once
    // (each is keyed ['lessons','by-parent', kind, id]) rather than one.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lessons', 'by-parent'] }),
    meta: { successMessage: 'Đã cập nhật trạng thái công bố cho cả chương trình' },
  });

  if (parentIds.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 dark:border-slate-600 dark:bg-slate-800/50">
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Áp dụng cho cả chương trình:</span>
      <button
        onClick={() => {
          if (confirm(`Công bố toàn bộ bài học trong "${programLabel}" (mọi chương/chủ đề)?`)) {
            bulkStatus.mutate('published');
          }
        }}
        disabled={bulkStatus.isPending}
        className="text-xs font-bold text-emerald-600 hover:underline disabled:opacity-50 dark:text-emerald-400"
      >
        Công bố toàn bộ chương trình
      </button>
      <button
        onClick={() => {
          if (confirm(`Chuyển toàn bộ bài học trong "${programLabel}" (mọi chương/chủ đề) về nháp?`)) {
            bulkStatus.mutate('draft');
          }
        }}
        disabled={bulkStatus.isPending}
        className="text-xs font-bold text-slate-500 hover:underline disabled:opacity-50 dark:text-slate-400"
      >
        Về nháp toàn bộ chương trình
      </button>
    </div>
  );
}

function LessonsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Selection lives in the URL (not local state) so that navigating into a
  // lesson's editor and hitting back restores exactly what was picked,
  // instead of resetting to a blank slate — same pattern as
  // student/exams/page.tsx's tab param and admin/catalog's grade/set/chapter.
  // That alone only survives the browser's Back button though — clicking
  // away to another admin page and back in via the sidebar nav link (a
  // plain `/admin/lessons`, no query string) would still lose it, so this
  // also backstops via sessionStorage.
  useUrlStateFallback('admin-lessons-selection');

  const gradeId = searchParams.get('grade') ? Number(searchParams.get('grade')) : null;
  const programKind = searchParams.get('program');
  const programId = searchParams.get('programId') ? Number(searchParams.get('programId')) : null;
  const activeProgram: ProgramTab | null =
    (programKind === 'textbookSet' || programKind === 'topicGroup') && programId !== null
      ? { kind: programKind, id: programId, label: '' }
      : null;

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value === null) params.delete(key);
      else params.set(key, value);
    }
    const query = params.toString();
    router.replace(query ? `/admin/lessons?${query}` : '/admin/lessons', { scroll: false });
  }

  const grades = useQuery({ queryKey: ['lookups', 'grades'], queryFn: () => apiClient.get<Grade[]>('/grades') });
  const sets = useQuery({
    queryKey: ['lookups', 'textbook-sets', gradeId],
    queryFn: () => apiClient.get<TextbookSet[]>(`/textbook-sets?gradeId=${gradeId}`),
    enabled: gradeId !== null,
  });
  const groups = useQuery({
    queryKey: ['lookups', 'topic-groups'],
    queryFn: () => apiClient.get<TopicGroup[]>('/topic-groups'),
  });

  // Program tabs = one per textbook-set (this grade) + one per topic-group (all —
  // chuyên đề content isn't grade-scoped). Each tab, once picked, resolves to its
  // chapters/topics below and each of those gets its own lessons card.
  const setTabs: ProgramTab[] = (sets.data ?? []).map((s) => ({
    kind: 'textbookSet' as const,
    id: s.id,
    label: s.name ?? '',
  }));
  const groupTabs: ProgramTab[] = (groups.data ?? []).map((g) => ({
    kind: 'topicGroup' as const,
    id: g.id,
    label: g.name ?? '',
  }));

  const chaptersOfSet = useQuery({
    queryKey: ['lookups', 'chapters', activeProgram?.kind === 'textbookSet' ? activeProgram.id : null],
    queryFn: () => apiClient.get<Chapter[]>(`/chapters?textbookSetId=${activeProgram!.id}`),
    enabled: activeProgram?.kind === 'textbookSet',
  });
  const topicsOfGroup = useQuery({
    queryKey: ['lookups', 'topics', activeProgram?.kind === 'topicGroup' ? activeProgram.id : null],
    queryFn: () => apiClient.get<Topic[]>(`/topics?topicGroupId=${activeProgram!.id}`),
    enabled: activeProgram?.kind === 'topicGroup',
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800 dark:text-white">Bài học theo chương</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Chọn khối lớp để xem các bộ chương trình (SGK + Chuyên đề), rồi soạn bài học cho từng chương/chủ đề.
        </p>
      </div>

      <AdminSelect
        className="max-w-xs"
        value={gradeId ?? ''}
        onChange={(e) =>
          updateParams({ grade: e.target.value || null, program: null, programId: null })
        }
      >
        <option value="">Chọn khối lớp...</option>
        {grades.data?.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </AdminSelect>

      {gradeId && (
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-700">
          {[...setTabs, ...groupTabs].map((t) => (
            <button
              key={`${t.kind}-${t.id}`}
              onClick={() => updateParams({ program: t.kind, programId: String(t.id) })}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-bold',
                activeProgram?.kind === t.kind && activeProgram.id === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {activeProgram?.kind === 'textbookSet' && (
        <div className="flex flex-col gap-4">
          <BulkPublishProgramButton
            parentType="chapter"
            parentIds={(chaptersOfSet.data ?? []).map((c) => c.id)}
            programLabel={
              setTabs.find((t) => t.kind === 'textbookSet' && t.id === activeProgram.id)?.label ?? 'chương trình này'
            }
          />
          {chaptersOfSet.data
            ?.slice()
            .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
            .map((c) => (
              <LessonsForParent key={c.id} parent={{ kind: 'chapter', id: c.id, label: c.name ?? '' }} />
            ))}
        </div>
      )}
      {activeProgram?.kind === 'topicGroup' && (
        <div className="flex flex-col gap-4">
          <BulkPublishProgramButton
            parentType="topic"
            parentIds={(topicsOfGroup.data ?? []).map((t) => t.id)}
            programLabel={
              groupTabs.find((t) => t.kind === 'topicGroup' && t.id === activeProgram.id)?.label ?? 'chương trình này'
            }
          />
          {topicsOfGroup.data
            ?.slice()
            .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
            .map((t) => (
              <LessonsForParent key={t.id} parent={{ kind: 'topic', id: t.id, label: t.name ?? '' }} />
            ))}
        </div>
      )}
    </div>
  );
}

export function AdminLessonsPageClient() {
  return (
    <Suspense fallback={<Loader />}>
      <LessonsContent />
    </Suspense>
  );
}
