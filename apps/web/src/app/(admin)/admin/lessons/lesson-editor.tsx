'use client';

import type {
  LessonContentBlock,
  LessonContentBlockType,
  LessonSummary,
  PracticeSetSummary,
  SafeQuestion,
} from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Clock3, FileDown, FileText, GripVertical, PenLine, Plus, PlayCircle, Shuffle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  AdminButton,
  AdminInput,
  AdminTextarea,
  PremiumTriToggle,
} from '@/components/shared/admin-ui';
import { MathContent } from '@/components/shared/math-content';
import { QuestionImportPanel } from '@/components/shared/question-import-panel';
import { TheoryContent } from '@/components/shared/theory-content';
import { ApiError, apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';

// Next.js only allows a page.tsx module to export `default` (plus a small
// fixed set of route conventions like `metadata`) — this file exists purely
// so `LessonEditor`/`Tab` can be exported and shared between the admin
// lessons list page (quick-edit popup) and the standalone lesson detail
// page, without either of those page.tsx files having to re-export them.
export const dialogCls =
  'max-w-3xl border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-[#1e293b] dark:text-slate-100 max-h-[85vh] overflow-y-auto';

export type Tab = { kind: 'chapter'; id: number; label: string } | { kind: 'topic'; id: number; label: string };

const BLOCK_TYPE_ICON = { video: PlayCircle, theory: FileText, pdf: FileDown } as const;
const BLOCK_TYPE_LABEL: Record<LessonContentBlockType, string> = {
  video: 'Video',
  theory: 'Lý thuyết',
  pdf: 'PDF',
};

type ContentItem =
  | { kind: 'block'; data: LessonContentBlock }
  | { kind: 'practiceSet'; data: PracticeSetSummary };

function BlockRow({ block, onSaved }: { block: LessonContentBlock; onSaved: () => void }) {
  const [collapsed, setCollapsed] = useState(false);
  const [title, setTitle] = useState(block.title ?? '');
  const [content, setContent] = useState(block.content ?? '');
  const [isPremium, setIsPremium] = useState<boolean | null>(block.isPremium);
  const dirty = title !== (block.title ?? '') || content !== (block.content ?? '') || isPremium !== block.isPremium;

  const save = useMutation({
    mutationFn: () => apiClient.patch(`/content-blocks/${block.id}`, { title: title || undefined, content, isPremium }),
    onSuccess: onSaved,
    meta: { successMessage: 'Đã lưu nội dung' },
  });
  const remove = useMutation({
    mutationFn: () => apiClient.delete(`/content-blocks/${block.id}`),
    onSuccess: onSaved,
    meta: { successMessage: 'Đã xóa nội dung' },
  });
  const Icon = BLOCK_TYPE_ICON[block.type];

  return (
    <div className="flex items-start gap-2">
      <GripVertical className="mt-3 h-4 w-4 shrink-0 cursor-grab text-slate-400" />
      <div className="flex-1 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/50">
        <div className={cn('flex items-center justify-between gap-2', !collapsed && 'mb-3')}>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
          >
            {collapsed ? <ChevronRight className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
            <Icon className="h-4 w-4 shrink-0" /> {BLOCK_TYPE_LABEL[block.type]}
            {collapsed && title && (
              <span className="min-w-0 flex-1 truncate normal-case text-slate-700 dark:text-slate-200">— {title}</span>
            )}
          </button>
          <button onClick={() => remove.mutate()} className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-red-500 dark:hover:bg-slate-800">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
        {!collapsed && (
          <div className="flex flex-col gap-3">
            <AdminInput
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Tên hiển thị (VD: "${BLOCK_TYPE_LABEL[block.type]} 1 - Giới thiệu")`}
            />
            {block.type === 'theory' ? (
              <div>
                <AdminTextarea
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Nội dung lý thuyết — hỗ trợ Markdown (#, **đậm**, ---, bảng), LaTeX ($...$, $$...$$, \[...\]) và HTML"
                />
                {content && (
                  <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                    <TheoryContent text={content} />
                  </div>
                )}
              </div>
            ) : (
              <AdminInput value={content} onChange={(e) => setContent(e.target.value)} placeholder="https://..." />
            )}
            <div className="flex items-end justify-between gap-3">
              <PremiumTriToggle label="Gói" value={isPremium} onChange={setIsPremium} className="w-40" />
              {dirty && (
                <AdminButton size="sm" onClick={() => save.mutate()} disabled={save.isPending}>
                  Lưu
                </AdminButton>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PracticeSetRow({ set, onSaved }: { set: PracticeSetSummary; onSaved: () => void }) {
  const queryClient = useQueryClient();
  const [collapsed, setCollapsed] = useState(false);
  const [title, setTitle] = useState(set.title ?? '');
  const [isPremium, setIsPremium] = useState<boolean | null>(set.isPremium);
  const [isRandom, setIsRandom] = useState(set.isRandom);
  const [randomQuestionCount, setRandomQuestionCount] = useState(set.randomQuestionCount?.toString() ?? '');
  const [durationMinutes, setDurationMinutes] = useState(set.durationMinutes?.toString() ?? '');
  const dirty =
    title !== (set.title ?? '') ||
    isPremium !== set.isPremium ||
    isRandom !== set.isRandom ||
    randomQuestionCount !== (set.randomQuestionCount?.toString() ?? '') ||
    durationMinutes !== (set.durationMinutes?.toString() ?? '');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const invalidateQuestions = () =>
    queryClient.invalidateQueries({ queryKey: ['practice-sets', set.id, 'questions'] });

  const save = useMutation({
    mutationFn: () =>
      apiClient.patch(`/practice-sets/${set.id}`, {
        title: title || undefined,
        isPremium,
        isRandom,
        randomQuestionCount: randomQuestionCount ? Number(randomQuestionCount) : null,
        durationMinutes: durationMinutes ? Number(durationMinutes) : null,
      }),
    onSuccess: onSaved,
    meta: { successMessage: 'Đã lưu bộ luyện tập' },
  });
  const remove = useMutation({
    mutationFn: () => apiClient.delete(`/practice-sets/${set.id}`),
    onSuccess: onSaved,
    onError: (err) => setDeleteError(err instanceof ApiError ? err.message : 'Không xóa được'),
    meta: { successMessage: 'Đã xóa bộ luyện tập' },
  });

  const questions = useQuery({
    queryKey: ['practice-sets', set.id, 'questions'],
    queryFn: () => apiClient.get<SafeQuestion[]>(`/practice-sets/${set.id}/questions`),
  });
  const detach = useMutation({
    mutationFn: (linkId: number) => apiClient.delete(`/practice-sets/${set.id}/questions/${linkId}`),
    onSuccess: invalidateQuestions,
    meta: { successMessage: 'Đã xóa câu hỏi khỏi bộ luyện tập' },
  });

  return (
    <div className="flex items-start gap-2">
      <GripVertical className="mt-3 h-4 w-4 shrink-0 cursor-grab text-slate-400" />
      <div className="flex-1 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/50">
        <div className={cn('flex items-center justify-between gap-2', !collapsed && 'mb-3')}>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
          >
            {collapsed ? <ChevronRight className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
            <PenLine className="h-4 w-4 shrink-0" /> Bài luyện tập
            {collapsed && title && (
              <span className="min-w-0 flex-1 truncate normal-case text-slate-700 dark:text-slate-200">— {title}</span>
            )}
          </button>
          <button onClick={() => remove.mutate()} className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-red-500 dark:hover:bg-slate-800">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
        {deleteError && <p className="mb-2 text-xs text-red-600">{deleteError}</p>}
        {!collapsed && (
          <div className="flex flex-col gap-3">
            <div className="flex items-end justify-between gap-3">
              <AdminInput
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Tên bộ luyện tập"
                className="flex-1"
              />
              <PremiumTriToggle label="Gói" value={isPremium} onChange={setIsPremium} className="w-40 shrink-0" />
              {dirty && (
                <AdminButton size="sm" onClick={() => save.mutate()} disabled={save.isPending}>
                  Lưu
                </AdminButton>
              )}
            </div>

            <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
              <button
                onClick={() => setIsRandom((v) => !v)}
                className={cn(
                  'flex h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-xs font-bold',
                  isRandom
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-slate-500 dark:bg-slate-700 dark:text-slate-300',
                )}
              >
                <Shuffle className="h-4 w-4" /> Trộn / random câu hỏi
              </button>
              {isRandom && (
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Số câu random mỗi lượt (trong {questions.data?.length ?? 0} câu)
                  </label>
                  <AdminInput
                    type="number"
                    min={1}
                    value={randomQuestionCount}
                    onChange={(e) => setRandomQuestionCount(e.target.value)}
                    placeholder="VD: 10"
                    className="w-32"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  <Clock3 className="h-3 w-3" /> Thời gian làm bài (phút)
                </label>
                <AdminInput
                  type="number"
                  min={1}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  placeholder="Không giới hạn"
                  className="w-32"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Câu hỏi ({questions.data?.length ?? 0})
              </p>
              <div className="flex flex-col gap-2">
                {questions.data?.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-200">
                      <MathContent text={q.content} />
                    </span>
                    <button
                      onClick={() => q.linkId && detach.mutate(q.linkId)}
                      className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-500 dark:hover:bg-slate-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                {questions.data?.length === 0 && (
                  <p className="text-sm text-slate-400">Chưa có câu hỏi nào trong bài luyện tập.</p>
                )}
              </div>
            </div>
            <QuestionImportPanel
              excludeIds={questions.data?.map((q) => q.id) ?? []}
              attachQuestion={(questionId) =>
                apiClient.post(`/practice-sets/${set.id}/questions`, { questionId }).then(invalidateQuestions)
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}

function AddBlockDraft({
  type,
  nextOrderIndex,
  lessonId,
  onDone,
}: {
  type: LessonContentBlockType;
  nextOrderIndex: number;
  lessonId: number;
  onDone: () => void;
}) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isPremium, setIsPremium] = useState<boolean | null>(null);

  const create = useMutation({
    mutationFn: () =>
      apiClient.post(`/lessons/${lessonId}/content-blocks`, {
        type,
        title: title || undefined,
        content,
        orderIndex: nextOrderIndex,
        isPremium,
      }),
    onSuccess: onDone,
    meta: { successMessage: 'Đã thêm nội dung mới' },
  });

  return (
    <div className="rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/50 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/5">
      <p className="mb-3 text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
        Thêm {BLOCK_TYPE_LABEL[type]} mới
      </p>
      <div className="flex flex-col gap-3">
        <AdminInput
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={`Tên hiển thị (VD: "${BLOCK_TYPE_LABEL[type]} 1 - Giới thiệu")`}
        />
        {type === 'theory' ? (
          <div>
            <AdminTextarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Nội dung lý thuyết — hỗ trợ Markdown (#, **đậm**, ---, bảng), LaTeX ($...$, $$...$$, \[...\]) và HTML"
            />
            {content && (
              <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                <TheoryContent text={content} />
              </div>
            )}
          </div>
        ) : (
          <AdminInput value={content} onChange={(e) => setContent(e.target.value)} placeholder="https://..." />
        )}
        <div className="flex items-end justify-between gap-3">
          <PremiumTriToggle label="Gói" value={isPremium} onChange={setIsPremium} className="w-40" />
          <div className="flex gap-2">
            <AdminButton size="sm" variant="outline" onClick={onDone}>
              Hủy
            </AdminButton>
            <AdminButton size="sm" onClick={() => create.mutate()} disabled={!content.trim() || create.isPending}>
              Thêm
            </AdminButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function ContentManager({ lessonId }: { lessonId: number }) {
  const queryClient = useQueryClient();
  const [draftType, setDraftType] = useState<LessonContentBlockType | null>(null);
  const [addingPracticeSet, setAddingPracticeSet] = useState(false);
  const [dragKey, setDragKey] = useState<string | null>(null);

  const blocksKey = ['lessons', lessonId, 'content-blocks'];
  const setsKey = ['practice-sets', 'by-lesson', lessonId];
  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: blocksKey });
    queryClient.invalidateQueries({ queryKey: setsKey });
  };

  const blocks = useQuery({
    queryKey: blocksKey,
    queryFn: () => apiClient.get<LessonContentBlock[]>(`/lessons/${lessonId}/content-blocks`),
  });
  const sets = useQuery({
    queryKey: setsKey,
    queryFn: () => apiClient.get<PracticeSetSummary[]>(`/practice-sets?lessonId=${lessonId}`),
  });

  const createPracticeSet = useMutation({
    mutationFn: (orderIndex: number) => apiClient.post('/practice-sets', { lessonId, orderIndex }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: setsKey });
      setAddingPracticeSet(false);
    },
    meta: { successMessage: 'Đã thêm bộ luyện tập' },
  });

  const reorder = useMutation({
    mutationFn: (ordered: ContentItem[]) =>
      Promise.all(
        ordered.map((item, i) =>
          item.kind === 'block'
            ? apiClient.patch(`/content-blocks/${item.data.id}`, { orderIndex: i })
            : apiClient.patch(`/practice-sets/${item.data.id}`, { orderIndex: i }),
        ),
      ),
    onSuccess: invalidateAll,
    meta: { successMessage: 'Đã lưu thứ tự nội dung' },
  });

  const items: ContentItem[] = [
    ...(blocks.data ?? []).map((b) => ({ kind: 'block' as const, data: b })),
    ...(sets.data ?? []).map((s) => ({ kind: 'practiceSet' as const, data: s })),
  ].sort((a, b) => a.data.orderIndex - b.data.orderIndex);

  const itemKey = (item: ContentItem) => `${item.kind}-${item.data.id}`;
  const nextOrderIndex = items.length === 0 ? 0 : Math.max(...items.map((i) => i.data.orderIndex)) + 1;

  function handleDrop(targetKey: string) {
    if (dragKey === null || dragKey === targetKey) return;
    const keys = items.map(itemKey);
    const from = keys.indexOf(dragKey);
    const to = keys.indexOf(targetKey);
    const reordered = [...items];
    reordered.splice(to, 0, reordered.splice(from, 1)[0]);
    reorder.mutate(reordered);
    setDragKey(null);
  }

  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <div
          key={itemKey(item)}
          draggable
          onDragStart={() => setDragKey(itemKey(item))}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => handleDrop(itemKey(item))}
          className={cn(dragKey === itemKey(item) && 'opacity-50')}
        >
          {item.kind === 'block' ? (
            <BlockRow block={item.data} onSaved={invalidateAll} />
          ) : (
            <PracticeSetRow set={item.data} onSaved={invalidateAll} />
          )}
        </div>
      ))}
      {items.length === 0 && (
        <p className="py-3 text-center text-sm text-slate-400">Bài học chưa có nội dung nào.</p>
      )}

      {draftType && (
        <AddBlockDraft
          type={draftType}
          nextOrderIndex={nextOrderIndex}
          lessonId={lessonId}
          onDone={() => {
            setDraftType(null);
            invalidateAll();
          }}
        />
      )}

      <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
        <AdminButton size="sm" variant="outline" onClick={() => setDraftType('video')}>
          <Plus className="h-4 w-4" /> Video
        </AdminButton>
        <AdminButton size="sm" variant="outline" onClick={() => setDraftType('theory')}>
          <Plus className="h-4 w-4" /> Lý thuyết
        </AdminButton>
        <AdminButton size="sm" variant="outline" onClick={() => setDraftType('pdf')}>
          <Plus className="h-4 w-4" /> PDF
        </AdminButton>
        <AdminButton
          size="sm"
          variant="outline"
          onClick={() => {
            setAddingPracticeSet(true);
            createPracticeSet.mutate(nextOrderIndex);
          }}
          disabled={addingPracticeSet}
        >
          <Plus className="h-4 w-4" /> Bộ luyện tập
        </AdminButton>
      </div>
    </div>
  );
}

/** The shared editing body for a lesson — its own title/status/premium fields
 * plus (when editing an existing lesson) the full content manager below.
 * Used both inside the quick-edit popup (`LessonEditModal`) and the
 * standalone "xem chi tiết" full page, so there's exactly one place that
 * knows how to save a lesson. */
export function LessonEditor({
  lesson,
  parent,
  onSaved,
}: {
  lesson: LessonSummary | { isNew: true };
  parent: Tab;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const isNew = 'isNew' in lesson;
  const [title, setTitle] = useState(isNew ? '' : lesson.title);
  const [status, setStatus] = useState<'draft' | 'published'>(isNew ? 'draft' : lesson.status);
  const [isPremiumDefault, setIsPremiumDefault] = useState<boolean | null>(
    isNew ? null : lesson.isPremiumDefault,
  );

  const listKey = ['lessons', 'by-parent', parent.kind, parent.id];

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = { title, isPremiumDefault };
      return isNew
        ? apiClient.post('/lessons', { ...payload, parentType: parent.kind, parentId: parent.id })
        : apiClient.patch(`/lessons/${lesson.id}`, payload);
    },
    onSuccess: async () => {
      if (!isNew) await apiClient.patch(`/lessons/${lesson.id}/status`, { status });
      queryClient.invalidateQueries({ queryKey: listKey });
      if (!isNew) queryClient.invalidateQueries({ queryKey: ['lessons', lesson.id] });
      onSaved();
    },
    meta: { successMessage: isNew ? 'Đã tạo bài học' : 'Đã lưu bài học' },
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
            Tên bài học
          </label>
          <AdminInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder='VD: "Bài 1: Số cộng và trừ trong phạm vi 10"'
          />
        </div>
        {!isNew && (
          <button
            onClick={() => setStatus((s) => (s === 'published' ? 'draft' : 'published'))}
            className={cn(
              'h-10 shrink-0 rounded-lg px-4 text-xs font-bold',
              status === 'published'
                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
            )}
          >
            {status === 'published' ? 'Đã công bố' : 'Nháp'}
          </button>
        )}
      </div>
      <PremiumTriToggle
        label="Gói mặc định cho cả bài học (áp dụng cho mục nào không set riêng)"
        value={isPremiumDefault}
        onChange={setIsPremiumDefault}
      />

      <AdminButton onClick={() => saveMutation.mutate()} disabled={!title.trim() || saveMutation.isPending}>
        Lưu bài học
      </AdminButton>

      {!isNew && (
        <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
          <p className="mb-3 text-sm font-bold text-slate-800 dark:text-white">
            Nội dung bài học (video, lý thuyết, PDF, bài luyện tập — kéo-thả để đổi thứ tự)
          </p>
          <ContentManager lessonId={lesson.id} />
        </div>
      )}
    </div>
  );
}
