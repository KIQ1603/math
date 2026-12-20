'use client';

import type {
  Chapter,
  DifficultyLevel,
  Grade,
  PaginatedResult,
  QuestionDetail,
  QuestionListItem,
  QuestionOption,
  QuestionType,
  TextbookSet,
} from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronLeft, ChevronRight, Pencil, PenLine, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AdminBadge, AdminButton, AdminCard, AdminInput, AdminSelect } from '@/components/shared/admin-ui';
import { MathContent } from '@/components/shared/math-content';
import { AnswerPreview } from '@/components/shared/question-answer-preview';
import { DIFFICULTY_BADGE, TYPE_BADGE } from '@/components/shared/question-answer-input';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useSessionState } from '@/lib/use-session-state';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

function QuestionRow({
  q,
  typeName,
  typeCode,
  difficultyName,
  difficultyCode,
  parentLabel,
  onDeleted,
}: {
  q: QuestionListItem;
  typeName: string;
  typeCode: string;
  difficultyName: string;
  difficultyCode: string;
  parentLabel: string | null;
  onDeleted: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const detail = useQuery({
    queryKey: queryKeys.questions.detail(q.id),
    queryFn: () => apiClient.get<QuestionDetail>(`/questions/${q.id}`),
    enabled: expanded,
  });
  const deleteMutation = useMutation({
    mutationFn: () => apiClient.delete(`/questions/${q.id}`),
    onSuccess: onDeleted,
  });

  const typeBadge = TYPE_BADGE[typeCode as keyof typeof TYPE_BADGE];
  const difficultyBadge = DIFFICULTY_BADGE[difficultyCode];
  const options =
    detail.data?.options && 'options' in detail.data.options
      ? (detail.data.options.options as QuestionOption[])
      : [];

  return (
    <AdminCard className="p-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-400">#Q{q.id}</span>
            <span className={cn('rounded px-2 py-0.5 text-[10px] font-bold uppercase', typeBadge?.className ?? 'bg-slate-100 text-slate-700')}>
              {typeName}
            </span>
            <span className={cn('rounded px-2 py-0.5 text-[10px] font-bold uppercase', difficultyBadge?.className ?? 'bg-slate-100 text-slate-700')}>
              {difficultyName}
            </span>
            {parentLabel ? (
              <AdminBadge variant="muted">{parentLabel}</AdminBadge>
            ) : (
              <AdminBadge variant="muted" className="italic">Chưa gán chương trình</AdminBadge>
            )}
          </div>
          <div className="mb-2 text-sm font-medium text-slate-800 dark:text-slate-100">
            <MathContent text={q.content} />
          </div>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400"
          >
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', expanded && 'rotate-180')} />
            {expanded ? 'Ẩn đáp án' : 'Xem đáp án / hướng dẫn giải'}
          </button>
          {expanded && detail.data && (
            <div className="mt-3">
              {typeCode !== 'essay' && (
                <AnswerPreview typeCode={typeCode} options={options} correctAnswer={detail.data.correctAnswer} />
              )}
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-500/20 dark:bg-emerald-500/10">
                <p className="mb-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">Hướng dẫn giải</p>
                <div className="text-sm text-emerald-800 dark:text-emerald-300">
                  <MathContent text={detail.data.solution} />
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 justify-end sm:w-9 sm:flex-col">
          <Link href={`/admin/questions/${q.id}/edit`} className="rounded-lg p-2 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-500/10">
            <Pencil className="h-[18px] w-[18px]" />
          </Link>
          <button
            onClick={() => confirm('Xóa câu hỏi này?') && deleteMutation.mutate()}
            className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10"
          >
            <Trash2 className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    </AdminCard>
  );
}

export default function AdminQuestionsPage() {
  const queryClient = useQueryClient();
  // Filter state survives navigating into a question's edit page and hitting
  // back (sessionStorage-backed) — see lib/use-session-state.ts.
  const [search, setSearch] = useSessionState('mv:filters:admin-questions:search', '');
  const [chapterId, setChapterId] = useSessionState('mv:filters:admin-questions:chapter', 'all');
  const [questionTypeId, setQuestionTypeId] = useSessionState('mv:filters:admin-questions:type', 'all');
  const [difficultyLevelId, setDifficultyLevelId] = useSessionState(
    'mv:filters:admin-questions:difficulty',
    'all',
  );
  const [page, setPage] = useSessionState('mv:filters:admin-questions:page', 1);

  const questionTypes = useQuery({ queryKey: ['lookups', 'question-types'], queryFn: () => apiClient.get<QuestionType[]>('/question-types') });
  const difficultyLevels = useQuery({ queryKey: ['lookups', 'difficulty-levels'], queryFn: () => apiClient.get<DifficultyLevel[]>('/difficulty-levels') });
  const chapters = useQuery({ queryKey: ['lookups', 'chapters'], queryFn: () => apiClient.get<Chapter[]>('/chapters') });
  const textbookSets = useQuery({ queryKey: ['lookups', 'textbook-sets'], queryFn: () => apiClient.get<TextbookSet[]>('/textbook-sets') });
  const grades = useQuery({ queryKey: ['lookups', 'grades'], queryFn: () => apiClient.get<Grade[]>('/grades') });
  const topics = useQuery({ queryKey: ['lookups', 'topics'], queryFn: () => apiClient.get<{ id: number; name: string | null; topicGroupId: number }[]>('/topics') });
  const topicGroups = useQuery({ queryKey: ['lookups', 'topic-groups'], queryFn: () => apiClient.get<{ id: number; name: string | null }[]>('/topic-groups') });

  const typeById = new Map((questionTypes.data ?? []).map((t) => [t.id, t]));
  const difficultyById = new Map((difficultyLevels.data ?? []).map((d) => [d.id, d]));
  const chapterById = new Map((chapters.data ?? []).map((c) => [c.id, c]));
  const textbookSetById = new Map((textbookSets.data ?? []).map((t) => [t.id, t]));
  const gradeById = new Map((grades.data ?? []).map((g) => [g.id, g]));
  const topicById = new Map((topics.data ?? []).map((t) => [t.id, t]));
  const topicGroupById = new Map((topicGroups.data ?? []).map((g) => [g.id, g]));

  function parentLabel(q: QuestionListItem) {
    if (q.parentType === null || q.parentId === null) return null;
    if (q.parentType === 'chapter') {
      const chapter = chapterById.get(q.parentId);
      if (!chapter) return 'Chương';
      const textbookSet = textbookSetById.get(chapter.textbookSetId);
      const grade = textbookSet ? gradeById.get(textbookSet.gradeId) : undefined;
      return [grade?.name, textbookSet?.name, chapter.name].filter(Boolean).join(' • ') || 'Chương';
    }
    const topic = topicById.get(q.parentId);
    if (!topic) return 'Chuyên đề';
    const group = topicGroupById.get(topic.topicGroupId);
    return [group?.name, topic.name].filter(Boolean).join(' • ') || 'Chuyên đề';
  }

  const questions = useQuery({
    queryKey: queryKeys.questions.list({ scope: 'system', search, chapterId, questionTypeId, difficultyLevelId, page }),
    queryFn: () => {
      const qs = new URLSearchParams();
      qs.set('ownerScope', 'system');
      if (search) qs.set('search', search);
      if (chapterId !== 'all' && chapterId !== 'unassigned') { qs.set('parentType', 'chapter'); qs.set('parentId', chapterId); }
      if (chapterId === 'unassigned') qs.set('unassigned', 'true');
      if (questionTypeId !== 'all') qs.set('questionTypeId', questionTypeId);
      if (difficultyLevelId !== 'all') qs.set('difficultyLevelId', difficultyLevelId);
      qs.set('page', String(page));
      qs.set('limit', '10');
      return apiClient.get<PaginatedResult<QuestionListItem>>(`/questions?${qs.toString()}`);
    },
  });

  function resetPage() { setPage(1); }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-xl font-bold text-slate-800 dark:text-white">Ngân hàng câu hỏi hệ thống</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            owner_scope = system — mọi giáo viên/học sinh đọc được, chỉ admin sửa/xóa.
          </p>
        </div>
        <Link href="/admin/questions/new">
          <AdminButton>
            <PenLine className="h-4 w-4" /> Tạo câu hỏi hệ thống
          </AdminButton>
        </Link>
      </div>

      <AdminCard className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <AdminInput
          value={search}
          onChange={(e) => { setSearch(e.target.value); resetPage(); }}
          placeholder="Tìm nội dung câu hỏi..."
          className="flex-1"
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <AdminSelect value={chapterId} onChange={(e) => { setChapterId(e.target.value); resetPage(); }}>
            <option value="all">Tất cả Chương</option>
            <option value="unassigned">Chưa gán chương trình</option>
            {(textbookSets.data ?? []).map((ts) => (
              <optgroup key={ts.id} label={`${gradeById.get(ts.gradeId)?.name ?? ''} - ${ts.name}`}>
                {(chapters.data ?? []).filter((c) => c.textbookSetId === ts.id).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </optgroup>
            ))}
          </AdminSelect>
          <AdminSelect value={questionTypeId} onChange={(e) => { setQuestionTypeId(e.target.value); resetPage(); }}>
            <option value="all">Loại câu hỏi</option>
            {(questionTypes.data ?? []).map((t) => (
              <option key={t.id} value={t.id}>{TYPE_BADGE[t.code]?.label ?? t.name}</option>
            ))}
          </AdminSelect>
          <AdminSelect value={difficultyLevelId} onChange={(e) => { setDifficultyLevelId(e.target.value); resetPage(); }}>
            <option value="all">Tất cả mức độ</option>
            {(difficultyLevels.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </AdminSelect>
        </div>
      </AdminCard>

      {questions.isLoading && <Loader />}
      {questions.data?.data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-400 dark:border-slate-600">
          Chưa có câu hỏi nào phù hợp.
        </p>
      )}

      <div className="flex flex-col gap-3">
        {questions.data?.data.map((q) => {
          const type = typeById.get(q.questionTypeId);
          const difficulty = difficultyById.get(q.difficultyLevelId);
          return (
            <QuestionRow
              key={q.id}
              q={q}
              typeName={type ? (TYPE_BADGE[type.code]?.label ?? type.name) : '—'}
              typeCode={type?.code ?? ''}
              difficultyName={difficulty?.name ?? '—'}
              difficultyCode={difficulty?.code ?? ''}
              parentLabel={parentLabel(q)}
              onDeleted={() => queryClient.invalidateQueries({ queryKey: ['questions'] })}
            />
          );
        })}
      </div>

      {questions.data && questions.data.meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 disabled:opacity-50 dark:border-slate-600 dark:text-slate-400">
            <ChevronLeft className="h-[18px] w-[18px]" />
          </button>
          <span className="px-3 text-sm font-bold text-slate-600 dark:text-slate-300">
            Trang {questions.data.meta.page}/{questions.data.meta.totalPages}
          </span>
          <button disabled={page >= questions.data.meta.totalPages} onClick={() => setPage((p) => p + 1)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 disabled:opacity-50 dark:border-slate-600 dark:text-slate-400">
            <ChevronRight className="h-[18px] w-[18px]" />
          </button>
        </div>
      )}
    </div>
  );
}
