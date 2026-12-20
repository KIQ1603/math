'use client';

import type { Chapter, Grade, LessonSummary, TextbookSet, Topic, TopicGroup } from '@mathverse/shared-types';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminInput,
  AdminSelect,
  AdminTextarea,
  PremiumBadge,
  PremiumTriToggle,
} from '@/components/shared/admin-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ApiError, apiClient } from '@/lib/api-client';
import { useUrlStateFallback } from '@/lib/use-url-state-fallback';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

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
  showStatus,
  initialStatus,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  initialValue?: string;
  showPremium?: boolean;
  initialPremium?: boolean | null;
  showStatus?: boolean;
  initialStatus?: 'draft' | 'published';
  onSubmit: (name: string, isPremiumDefault?: boolean | null, status?: 'draft' | 'published') => void;
}) {
  const [value, setValue] = useState(initialValue ?? '');
  const [premium, setPremium] = useState<boolean | null>(initialPremium ?? null);
  const [status, setStatus] = useState<'draft' | 'published'>(initialStatus ?? 'draft');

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
      setStatus(initialStatus ?? 'draft');
    }
  }, [open, initialValue, initialPremium, initialStatus]);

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
          {showStatus && (
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                Trạng thái
              </label>
              <AdminSelect value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}>
                <option value="draft">Nháp</option>
                <option value="published">Công khai</option>
              </AdminSelect>
            </div>
          )}
          {showPremium && (
            <PremiumTriToggle
              label="Khoá/Miễn phí — áp dụng cho toàn bộ chương/bài học bên trong (trừ khi cấp cao hơn đã khoá sẵn)"
              value={premium}
              onChange={setPremium}
            />
          )}
          <AdminButton
            onClick={() => {
              if (!value.trim()) return;
              onSubmit(value.trim(), showPremium ? premium : undefined, showStatus ? status : undefined);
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
            label="Khoá/Miễn phí — áp dụng cho toàn bộ chương/bài học bên trong (trừ khi cấp cao hơn đã khoá sẵn)"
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

interface ParsedChapter {
  name: string;
  lessons: string[];
}

const BULK_IMPORT_EXAMPLE = `Chương 1: Mệnh đề - Tập hợp
  Bài 1: Mệnh đề
  Bài 2: Tập hợp
Chương 2: Bất phương trình
  Bài 1: Bất phương trình bậc nhất
  Bài 2: Hệ bất phương trình bậc nhất hai ẩn`;

/** Dòng không thụt lề (và không mở đầu bằng gạch đầu dòng) = tên chương;
 * dòng thụt lề (space/tab) hoặc mở đầu bằng "-"/"*"/"•"/"+" ngay bên dưới =
 * tên bài học thuộc chương gần nhất phía trên. Dòng bài học xuất hiện trước
 * khi có chương nào thì bị bỏ qua (không có chương cha để gắn vào). */
function parseBulkOutline(text: string): ParsedChapter[] {
  const chapters: ParsedChapter[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const isLessonLine = /^[ \t]/.test(rawLine) || /^[-*•+]\s/.test(rawLine.trim());
    const cleaned = rawLine.trim().replace(/^[-*•+]\s+/, '');
    if (!cleaned) continue;
    if (isLessonLine) {
      chapters[chapters.length - 1]?.lessons.push(cleaned);
    } else {
      chapters.push({ name: cleaned, lessons: [] });
    }
  }
  return chapters;
}

function BulkImportDialog({
  open,
  onOpenChange,
  onImport,
  isImporting,
  progress,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (chapters: ParsedChapter[]) => void;
  isImporting: boolean;
  progress: { current: number; total: number } | null;
}) {
  const [text, setText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setText('');
  }, [open]);

  const parsed = parseBulkOutline(text);
  const totalLessons = parsed.reduce((sum, c) => sum + c.lessons.length, 0);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setText(String(reader.result ?? ''));
    reader.readAsText(file);
    e.target.value = ''; // cho phép chọn lại đúng file đó lần sau
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !isImporting && onOpenChange(o)}>
      <DialogContent className={cn(dialogCls, 'max-w-2xl')}>
        <DialogHeader>
          <DialogTitle>Nhập hàng loạt chương &amp; bài học</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <p className="mb-1 font-bold">Định dạng:</p>
            <p>
              Dòng không thụt lề = tên chương. Dòng thụt lề (hoặc bắt đầu bằng &quot;-&quot;) ngay bên
              dưới = bài học thuộc chương đó. Dán được nhiều chương liên tiếp, hoặc chỉ 1 chương cũng
              được.
            </p>
            <pre className="mt-2 whitespace-pre-wrap rounded bg-white p-2 font-mono dark:bg-slate-900">
              {BULK_IMPORT_EXAMPLE}
            </pre>
            <p className="mt-2">
              Gói Premium/Free của chương và bài học tạo ra sẽ để &quot;Kế thừa&quot; — vào sửa lại
              từng cái sau nếu cần.
            </p>
          </div>

          <div>
            <AdminButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
            >
              <Upload className="h-3.5 w-3.5" /> Tải file .txt
            </AdminButton>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,text/plain"
              onChange={handleFile}
              className="hidden"
            />
          </div>

          <AdminTextarea
            rows={12}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Dán nội dung khung chương trình vào đây, hoặc bấm 'Tải file .txt' ở trên..."
            className="font-mono text-xs"
            disabled={isImporting}
          />

          {text.trim() && (
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sẽ tạo: <span className="font-bold text-indigo-600 dark:text-indigo-400">{parsed.length}</span>{' '}
              chương, <span className="font-bold text-indigo-600 dark:text-indigo-400">{totalLessons}</span> bài
              học.
            </p>
          )}

          {isImporting && progress && (
            <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
              Đang tạo... {progress.current}/{progress.total}
            </p>
          )}

          <AdminButton disabled={isImporting || parsed.length === 0} onClick={() => onImport(parsed)}>
            {isImporting ? 'Đang nhập...' : `Nhập${parsed.length > 0 ? ` (${parsed.length} chương)` : ''}`}
          </AdminButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Chapter list for the SGK branch — same drag-reorder as ReorderableList,
 * but each row doubles as an accordion: click it to expand/collapse its
 * lessons inline (click again to collapse), with a small "N bài" count
 * always visible even collapsed. The nested "add/edit lesson" flow only
 * ever touches title + isPremiumDefault — full content editing (video/
 * theory/examples) still happens on the dedicated Bài học page, reached
 * here via the small external-link icon on each lesson row. */
function ChapterAccordionList({
  chapters,
  expandedId,
  onToggleExpand,
  onReorder,
  onEditChapter,
  onDeleteChapter,
}: {
  chapters: Chapter[];
  expandedId: number | null;
  onToggleExpand: (chapterId: number) => void;
  onReorder: (orderedIds: number[]) => Promise<unknown>;
  onEditChapter: (chapter: Chapter) => void;
  onDeleteChapter: (chapter: Chapter) => void;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [dragId, setDragId] = useState<number | null>(null);
  const [localOrder, setLocalOrder] = useState<number[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lessonDialog, setLessonDialog] = useState<
    { mode: 'new'; chapterId: number } | { mode: 'edit'; lesson: LessonSummary } | null
  >(null);

  const serverSorted = [...chapters].sort(
    (a, b) => (a.orderIndex ?? Number.MAX_SAFE_INTEGER) - (b.orderIndex ?? Number.MAX_SAFE_INTEGER),
  );

  useEffect(() => {
    if (!localOrder) return;
    const serverIds = serverSorted.map((i) => i.id);
    if (serverIds.length === localOrder.length && serverIds.every((id, i) => id === localOrder[i])) {
      setLocalOrder(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapters]);

  const byId = new Map(chapters.map((c) => [c.id, c]));
  const sorted = localOrder
    ? localOrder.map((id) => byId.get(id)).filter((x): x is Chapter => !!x)
    : serverSorted;

  // One lessons query per chapter, always on — gives every row's "N bài"
  // count for free (not just the expanded one) and means expanding is
  // instant, no per-click fetch/spinner.
  const lessonQueries = useQueries({
    queries: sorted.map((c) => ({
      queryKey: ['lookups', 'lessons', 'chapter', c.id],
      queryFn: () =>
        apiClient.get<{ data: LessonSummary[]; meta: { total: number } }>(
          `/lessons?parentType=chapter&parentId=${c.id}&limit=100`,
        ),
    })),
  });
  const lessonsByChapter = new Map(sorted.map((c, i) => [c.id, lessonQueries[i]?.data?.data ?? []]));

  const invalidateLessons = (chapterId: number) =>
    queryClient.invalidateQueries({ queryKey: ['lookups', 'lessons', 'chapter', chapterId] });

  const saveLesson = useMutation({
    mutationFn: (vars: { id?: number; chapterId: number; title: string; isPremiumDefault?: boolean | null }) =>
      vars.id
        ? apiClient.patch(`/lessons/${vars.id}`, { title: vars.title, isPremiumDefault: vars.isPremiumDefault })
        : apiClient.post('/lessons', {
            parentType: 'chapter',
            parentId: vars.chapterId,
            title: vars.title,
            isPremiumDefault: vars.isPremiumDefault,
          }),
    onSuccess: (_data, vars) => invalidateLessons(vars.chapterId),
    meta: { successMessage: 'Đã lưu bài học' },
  });
  const deleteLesson = useMutation({
    mutationFn: (vars: { id: number; chapterId: number }) => apiClient.delete(`/lessons/${vars.id}`),
    onSuccess: (_data, vars) => invalidateLessons(vars.chapterId),
    meta: { successMessage: 'Đã xóa bài học' },
  });

  async function handleDrop(targetId: number) {
    const draggedId = dragId;
    setDragId(null);
    if (draggedId === null || draggedId === targetId) return;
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
      {sorted.map((chapter) => {
        const lessons = [...(lessonsByChapter.get(chapter.id) ?? [])].sort(
          (a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0),
        );
        const isExpanded = expandedId === chapter.id;
        return (
          <div
            key={chapter.id}
            draggable
            onDragStart={() => setDragId(chapter.id)}
            onDragEnd={() => setDragId(null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDrop(chapter.id)}
            className={cn(cardCls, 'bg-white dark:bg-slate-800/50', dragId === chapter.id && 'opacity-50')}
          >
            <div className="flex items-center gap-2 px-3 py-2.5">
              <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-400" />
              <button
                onClick={() => onToggleExpand(chapter.id)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                )}
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                  {chapter.name ?? `#${chapter.id}`}
                </span>
                <AdminBadge variant="muted">{lessons.length} bài</AdminBadge>
                <PremiumBadge value={chapter.isPremiumDefault} />
              </button>
              <button
                onClick={() => onEditChapter(chapter)}
                className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-indigo-600 dark:hover:bg-slate-800"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                onClick={() => onDeleteChapter(chapter)}
                className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-red-500 dark:hover:bg-slate-800"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            {isExpanded && (
              <div className="flex flex-col gap-1.5 border-t border-slate-100 px-3 py-2.5 dark:border-slate-700">
                {lessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-900/40"
                  >
                    <span className="min-w-0 flex-1 truncate text-sm text-slate-700 dark:text-slate-200">
                      {lesson.title}
                    </span>
                    <PremiumBadge value={lesson.isPremiumDefault} />
                    <AdminBadge variant={lesson.status === 'published' ? 'success' : 'muted'}>
                      {lesson.status === 'published' ? 'Công khai' : 'Nháp'}
                    </AdminBadge>
                    <button
                      onClick={() => router.push(`/admin/lessons/${lesson.id}`)}
                      title="Soạn nội dung đầy đủ"
                      className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setLessonDialog({ mode: 'edit', lesson })}
                      title="Sửa"
                      className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() =>
                        confirm(`Xóa bài học "${lesson.title}"?`) &&
                        deleteLesson.mutate({ id: lesson.id, chapterId: chapter.id })
                      }
                      title="Xóa"
                      className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-500 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {lessons.length === 0 && (
                  <p className="py-1 text-center text-xs text-slate-400">Chưa có bài học nào.</p>
                )}
                <button
                  onClick={() => setLessonDialog({ mode: 'new', chapterId: chapter.id })}
                  className="mt-1 flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2 text-xs font-bold text-indigo-600 hover:bg-indigo-50 dark:border-slate-600 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm bài học
                </button>
              </div>
            )}
          </div>
        );
      })}
      {sorted.length === 0 && (
        <p className="py-4 text-center text-sm text-slate-400">Chưa có chương nào.</p>
      )}

      <SimpleNamePrompt
        open={!!lessonDialog}
        onOpenChange={(o) => !o && setLessonDialog(null)}
        title={lessonDialog?.mode === 'edit' ? 'Sửa bài học' : 'Thêm bài học'}
        initialValue={lessonDialog?.mode === 'edit' ? lessonDialog.lesson.title : ''}
        showPremium
        initialPremium={lessonDialog?.mode === 'edit' ? lessonDialog.lesson.isPremiumDefault : null}
        onSubmit={(title, isPremiumDefault) => {
          if (!lessonDialog) return;
          saveLesson.mutate(
            lessonDialog.mode === 'edit'
              ? { id: lessonDialog.lesson.id, chapterId: lessonDialog.lesson.parentId, title, isPremiumDefault }
              : { chapterId: lessonDialog.chapterId, title, isPremiumDefault },
          );
        }}
      />
    </div>
  );
}

function SgkBranch() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Selection lives in the URL (not local state) so that navigating away —
  // e.g. to a lesson's full editor page — and hitting back restores exactly
  // what was picked (grade/set/expanded chapter), instead of resetting to a
  // blank slate. Same pattern as student/exams/page.tsx's tab param.
  const gradeId = searchParams.get('grade') ? Number(searchParams.get('grade')) : null;
  const setId = searchParams.get('set') ? Number(searchParams.get('set')) : null;
  const expandedChapterId = searchParams.get('chapter') ? Number(searchParams.get('chapter')) : null;

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value === null) params.delete(key);
      else params.set(key, value);
    }
    const query = params.toString();
    router.replace(query ? `/admin/catalog?${query}` : '/admin/catalog', { scroll: false });
  }

  const [gradeDialog, setGradeDialog] = useState(false);
  const [setDialog, setSetDialog] = useState<{ mode: 'new' } | { mode: 'edit'; set: TextbookSet } | null>(null);
  const [setError, setSetError] = useState<string | null>(null);
  const [chapterDialog, setChapterDialog] = useState<{ mode: 'new' } | { mode: 'edit'; chapter: Chapter } | null>(
    null,
  );
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ current: number; total: number } | null>(null);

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
  const saveSet = useMutation({
    mutationFn: (vars: {
      id?: number;
      name: string;
      isPremiumDefault?: boolean | null;
      status?: 'draft' | 'published';
    }) =>
      vars.id
        ? apiClient.patch(`/textbook-sets/${vars.id}`, {
            name: vars.name,
            isPremiumDefault: vars.isPremiumDefault,
            status: vars.status,
          })
        : apiClient.post('/textbook-sets', {
            name: vars.name,
            gradeId,
            isPremiumDefault: vars.isPremiumDefault,
            status: vars.status,
          }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lookups', 'textbook-sets', gradeId] }),
    meta: { successMessage: 'Đã lưu bộ sách' },
  });
  const deleteSet = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/textbook-sets/${id}`),
    onSuccess: (_data, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['lookups', 'textbook-sets', gradeId] });
      setSetError(null);
      if (setId === deletedId) updateParams({ set: null, chapter: null });
    },
    onError: (err) => setSetError(err instanceof ApiError ? err.message : 'Không xóa được bộ sách'),
    meta: { successMessage: 'Đã xóa bộ sách' },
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
  // Sequential, not Promise.all — createChapter/createLesson each compute
  // "current max orderIndex + 1" server-side, so firing them in parallel
  // would race and land several rows on the same orderIndex.
  const bulkImport = useMutation({
    mutationFn: async (parsedChapters: ParsedChapter[]) => {
      const total = parsedChapters.reduce((sum, c) => sum + 1 + c.lessons.length, 0);
      let done = 0;
      setBulkProgress({ current: 0, total });
      for (const ch of parsedChapters) {
        const chapter = await apiClient.post<Chapter>('/chapters', {
          name: ch.name,
          textbookSetId: setId,
          isPremiumDefault: null,
        });
        done += 1;
        setBulkProgress({ current: done, total });
        for (const lessonTitle of ch.lessons) {
          await apiClient.post('/lessons', {
            parentType: 'chapter',
            parentId: chapter.id,
            title: lessonTitle,
            isPremiumDefault: null,
          });
          done += 1;
          setBulkProgress({ current: done, total });
        }
      }
    },
    onSettled: () => {
      setBulkProgress(null);
      queryClient.invalidateQueries({ queryKey: ['lookups', 'chapters', setId] });
    },
    onSuccess: () => setBulkDialogOpen(false),
    meta: {
      successMessage: 'Đã nhập khung chương trình',
      errorMessage: 'Có lỗi khi nhập — một số chương/bài có thể đã được tạo, kiểm tra danh sách rồi thử lại phần còn thiếu.',
    },
  });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-6">
      <AdminCard className="p-4 lg:col-span-1">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">Khối lớp</h3>
          <button onClick={() => setGradeDialog(true)} className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-col gap-1">
          {grades.data?.map((g) => (
            <button
              key={g.id}
              onClick={() => updateParams({ grade: String(g.id), set: null, chapter: null })}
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

      <AdminCard className="p-4 lg:col-span-2">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">Bộ sách</h3>
          {gradeId && (
            <button onClick={() => setSetDialog({ mode: 'new' })} className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10">
              <Plus className="h-4 w-4" />
            </button>
          )}
        </div>
        {!gradeId && <p className="text-sm text-slate-400">Chọn khối lớp trước.</p>}
        {setError && <p className="mb-2 text-xs font-medium text-red-600">{setError}</p>}
        <div className="flex flex-col gap-1">
          {sets.data?.map((s) => (
            <div key={s.id} className="flex items-center gap-1">
              <button
                onClick={() => updateParams({ set: String(s.id), chapter: null })}
                className={cn(
                  'flex flex-1 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium',
                  setId === s.id
                    ? 'bg-indigo-600/10 font-bold text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800',
                )}
              >
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                <PremiumBadge value={s.isPremiumDefault} />
                <AdminBadge variant={s.status === 'published' ? 'success' : 'muted'}>
                  {s.status === 'published' ? 'Công khai' : 'Nháp'}
                </AdminBadge>
              </button>
              <button
                onClick={() => setSetDialog({ mode: 'edit', set: s })}
                title="Sửa bộ sách"
                className="shrink-0 p-1.5 text-slate-400 hover:text-indigo-600"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => confirm(`Xóa bộ sách "${s.name}"?`) && deleteSet.mutate(s.id)}
                title="Xóa bộ sách"
                className="shrink-0 p-1.5 text-slate-400 hover:text-red-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </AdminCard>

      <AdminCard className="p-4 lg:col-span-3">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">Chương</h3>
          {setId && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => setBulkDialogOpen(true)}
                title="Nhập hàng loạt chương & bài học"
                className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
              >
                <Upload className="h-4 w-4" />
              </button>
              <button
                onClick={() => setChapterDialog({ mode: 'new' })}
                title="Thêm chương"
                className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
        {!setId && <p className="text-sm text-slate-400">Chọn bộ sách trước.</p>}
        {setId && chapters.data && (
          <ChapterAccordionList
            chapters={chapters.data}
            expandedId={expandedChapterId}
            onToggleExpand={(id) => updateParams({ chapter: expandedChapterId === id ? null : String(id) })}
            onReorder={(ids) => reorderChapters.mutateAsync(ids)}
            onEditChapter={(c) => setChapterDialog({ mode: 'edit', chapter: c })}
            onDeleteChapter={(c) => confirm(`Xóa chương "${c.name}"?`) && deleteChapter.mutate(c.id)}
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
        open={!!setDialog}
        onOpenChange={(o) => !o && setSetDialog(null)}
        title={setDialog?.mode === 'edit' ? 'Sửa bộ sách' : 'Thêm bộ sách'}
        initialValue={setDialog?.mode === 'edit' ? (setDialog.set.name ?? '') : ''}
        showPremium
        initialPremium={setDialog?.mode === 'edit' ? setDialog.set.isPremiumDefault : null}
        showStatus
        initialStatus={setDialog?.mode === 'edit' ? setDialog.set.status : 'draft'}
        onSubmit={(name, isPremiumDefault, status) =>
          saveSet.mutate({
            id: setDialog?.mode === 'edit' ? setDialog.set.id : undefined,
            name,
            isPremiumDefault,
            status,
          })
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
      <BulkImportDialog
        open={bulkDialogOpen}
        onOpenChange={setBulkDialogOpen}
        onImport={(parsedChapters) => bulkImport.mutate(parsedChapters)}
        isImporting={bulkImport.isPending}
        progress={bulkProgress}
      />
    </div>
  );
}

function ChuyenDeBranch() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  const groupId = searchParams.get('group') ? Number(searchParams.get('group')) : null;
  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value === null) params.delete(key);
      else params.set(key, value);
    }
    const query = params.toString();
    router.replace(query ? `/admin/catalog?${query}` : '/admin/catalog', { scroll: false });
  }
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
          <button onClick={() => setGroupDialog(true)} className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-col gap-1">
          {groups.data?.map((g) => (
            <div key={g.id} className="flex items-center gap-1">
              <button
                onClick={() => updateParams({ group: String(g.id) })}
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
              className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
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

function CatalogContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Backstops the URL-param persistence below for the "clicked away to another
  // admin page and back in via the sidebar nav link" case — plain URL params
  // only survive the browser's own Back button, not a static nav link.
  useUrlStateFallback('admin-catalog-selection');
  const branch: 'sgk' | 'chuyen_de' = searchParams.get('branch') === 'chuyen_de' ? 'chuyen_de' : 'sgk';
  const setBranch = (next: 'sgk' | 'chuyen_de') => {
    // Switching branch drops the other branch's selection params (grade/
    // set/chapter vs group) so stale ones don't linger pointlessly in the URL.
    const params = new URLSearchParams();
    if (next === 'chuyen_de') params.set('branch', next);
    const query = params.toString();
    router.replace(query ? `/admin/catalog?${query}` : '/admin/catalog', { scroll: false });
  };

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

export default function AdminCatalogPage() {
  return (
    <Suspense fallback={<Loader />}>
      <CatalogContent />
    </Suspense>
  );
}
