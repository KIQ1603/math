'use client';

import type {
  Chapter,
  Grade,
  LessonContentBlock,
  LessonContentBlockType,
  LessonSummary,
  PracticeSetSummary,
  SafeQuestion,
  TextbookSet,
  Topic,
  TopicGroup,
} from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileDown, FileText, GripVertical, PenLine, Plus, PlayCircle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminInput,
  AdminSelect,
  AdminTextarea,
  PremiumTriToggle,
} from '@/components/shared/admin-ui';
import { MathContent } from '@/components/shared/math-content';
import { QuestionImportPanel } from '@/components/shared/question-import-panel';
import { ApiError, apiClient } from '@/lib/api-client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const dialogCls =
  'max-w-3xl border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-[#1e293b] dark:text-slate-100 max-h-[85vh] overflow-y-auto';

type Tab = { kind: 'chapter'; id: number; label: string } | { kind: 'topic'; id: number; label: string };

const BLOCK_TYPE_ICON = { video: PlayCircle, theory: FileText, pdf: FileDown } as const;
const BLOCK_TYPE_LABEL: Record<LessonContentBlockType, string> = {
  video: 'Video',
  theory: 'Lý thuyết',
  pdf: 'PDF',
};

function LessonRow({ lesson, onEdit }: { lesson: LessonSummary; onEdit: () => void }) {
  return (
    <button
      onClick={onEdit}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition-colors hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800/50"
    >
      <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-800 dark:text-white">
        {lesson.title}
      </span>
      <AdminBadge variant={lesson.status === 'published' ? 'success' : 'muted'}>
        {lesson.status === 'published' ? 'Đã công bố' : 'Nháp'}
      </AdminBadge>
    </button>
  );
}

type ContentItem =
  | { kind: 'block'; data: LessonContentBlock }
  | { kind: 'practiceSet'; data: PracticeSetSummary };

function BlockRow({ block, onSaved }: { block: LessonContentBlock; onSaved: () => void }) {
  const [title, setTitle] = useState(block.title ?? '');
  const [content, setContent] = useState(block.content ?? '');
  const [isPremium, setIsPremium] = useState<boolean | null>(block.isPremium);
  const dirty = title !== (block.title ?? '') || content !== (block.content ?? '') || isPremium !== block.isPremium;

  const save = useMutation({
    mutationFn: () => apiClient.patch(`/content-blocks/${block.id}`, { title: title || undefined, content, isPremium }),
    onSuccess: onSaved,
  });
  const remove = useMutation({
    mutationFn: () => apiClient.delete(`/content-blocks/${block.id}`),
    onSuccess: onSaved,
  });
  const Icon = BLOCK_TYPE_ICON[block.type];

  return (
    <div className="flex items-start gap-2">
      <GripVertical className="mt-3 h-4 w-4 shrink-0 cursor-grab text-slate-400" />
      <div className="flex-1 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/50">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <Icon className="h-4 w-4" /> {BLOCK_TYPE_LABEL[block.type]}
          </div>
          <button onClick={() => remove.mutate()} className="text-slate-400 hover:text-red-500">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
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
                placeholder="Nội dung lý thuyết, hỗ trợ LaTeX $...$"
              />
              {content && (
                <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800">
                  <MathContent text={content} />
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
      </div>
    </div>
  );
}

function PracticeSetRow({ set, onSaved }: { set: PracticeSetSummary; onSaved: () => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(set.title ?? '');
  const [isPremium, setIsPremium] = useState<boolean | null>(set.isPremium);
  const dirty = title !== (set.title ?? '') || isPremium !== set.isPremium;
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const invalidateQuestions = () =>
    queryClient.invalidateQueries({ queryKey: ['practice-sets', set.id, 'questions'] });

  const save = useMutation({
    mutationFn: () => apiClient.patch(`/practice-sets/${set.id}`, { title: title || undefined, isPremium }),
    onSuccess: onSaved,
  });
  const remove = useMutation({
    mutationFn: () => apiClient.delete(`/practice-sets/${set.id}`),
    onSuccess: onSaved,
    onError: (err) => setDeleteError(err instanceof ApiError ? err.message : 'Không xóa được'),
  });

  const questions = useQuery({
    queryKey: ['practice-sets', set.id, 'questions'],
    queryFn: () => apiClient.get<SafeQuestion[]>(`/practice-sets/${set.id}/questions`),
  });
  const detach = useMutation({
    mutationFn: (linkId: number) => apiClient.delete(`/practice-sets/${set.id}/questions/${linkId}`),
    onSuccess: invalidateQuestions,
  });

  return (
    <div className="flex items-start gap-2">
      <GripVertical className="mt-3 h-4 w-4 shrink-0 cursor-grab text-slate-400" />
      <div className="flex-1 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/50">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <PenLine className="h-4 w-4" /> Bài luyện tập
          </div>
          <button onClick={() => remove.mutate()} className="text-slate-400 hover:text-red-500">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
        {deleteError && <p className="mb-2 text-xs text-red-600">{deleteError}</p>}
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
                    className="shrink-0 text-slate-400 hover:text-red-500"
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
          <AdminTextarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nội dung lý thuyết, hỗ trợ LaTeX $...$"
          />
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

function LessonEditModal({
  lesson,
  parent,
  onClose,
}: {
  lesson: LessonSummary | { isNew: true };
  parent: Tab;
  onClose: () => void;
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
      onClose();
    },
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={dialogCls}>
        <DialogHeader>
          <DialogTitle>{isNew ? 'Thêm bài học' : 'Chỉnh sửa bài học'}</DialogTitle>
        </DialogHeader>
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
      </DialogContent>
    </Dialog>
  );
}

function LessonsForParent({ parent }: { parent: Tab }) {
  const [editing, setEditing] = useState<LessonSummary | { isNew: true } | null>(null);
  const lessons = useQuery({
    queryKey: ['lessons', 'by-parent', parent.kind, parent.id],
    queryFn: () =>
      apiClient.get<{ data: LessonSummary[]; meta: { total: number } }>(
        `/lessons?parentType=${parent.kind}&parentId=${parent.id}&limit=100`,
      ),
  });

  return (
    <AdminCard className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800 dark:text-white">{parent.label}</h3>
        <AdminButton size="sm" variant="outline" onClick={() => setEditing({ isNew: true })}>
          <Plus className="h-4 w-4" /> Thêm bài học
        </AdminButton>
      </div>
      <div className="flex flex-col gap-2">
        {lessons.data?.data.map((l) => (
          <LessonRow key={l.id} lesson={l} onEdit={() => setEditing(l)} />
        ))}
        {lessons.data?.data.length === 0 && (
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

export default function AdminLessonsPage() {
  const [gradeId, setGradeId] = useState<number | null>(null);
  const [activeProgram, setActiveProgram] = useState<ProgramTab | null>(null);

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
        onChange={(e) => {
          setGradeId(e.target.value ? Number(e.target.value) : null);
          setActiveProgram(null);
        }}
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
              onClick={() => setActiveProgram(t)}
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
