'use client';

import type {
  Chapter,
  DifficultyLevel,
  ExamSummary,
  Grade,
  PaginatedResult,
  QuestionDetail,
  QuestionListItem,
  QuestionOption,
  QuestionType,
  TextbookSet,
} from '@mathverse/shared-types';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Layers,
  ListChecks,
  Pencil,
  PenLine,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { MathContent } from '@/components/shared/math-content';
import { DIFFICULTY_BADGE, TYPE_BADGE } from '@/components/shared/question-answer-input';
import { AnswerPreview } from '@/components/shared/question-answer-preview';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useSessionState } from '@/lib/use-session-state';
import { cn } from '@/lib/utils';

const MULTIPLE_CHOICE_CODES = ['single_choice', 'multiple_choice', 'true_false'];

function QuestionCard({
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
  const queryClient = useQueryClient();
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

  const duplicateMutation = useMutation({
    mutationFn: async () => {
      const full = await apiClient.get<QuestionDetail>(`/questions/${q.id}`);
      return apiClient.post('/questions', {
        questionTypeId: full.questionTypeId,
        difficultyLevelId: full.difficultyLevelId,
        parentType: full.parentType ?? undefined,
        parentId: full.parentId ?? undefined,
        content: full.content,
        options: full.options ?? undefined,
        correctAnswer: full.correctAnswer ?? undefined,
        solution: full.solution,
        // ownerScope omitted — a duplicate is always this teacher's own
        // private copy, never 'system' regardless of the original's scope.
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['questions'] }),
  });

  const typeBadge = TYPE_BADGE[typeCode as keyof typeof TYPE_BADGE];
  const difficultyBadge = DIFFICULTY_BADGE[difficultyCode];
  const options =
    detail.data?.options && 'options' in detail.data.options
      ? (detail.data.options.options as QuestionOption[])
      : [];

  return (
    <div className="group relative rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-indigo-300 hover:shadow-md">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-400">#Q{q.id}</span>
            <div className="h-1 w-1 rounded-full bg-slate-300" />
            <span
              className={cn(
                'rounded px-2 py-0.5 text-[10px] font-bold uppercase',
                typeBadge?.className ?? 'bg-slate-100 text-slate-700',
              )}
            >
              {typeName}
            </span>
            <span
              className={cn(
                'rounded px-2 py-0.5 text-[10px] font-bold uppercase',
                difficultyBadge?.className ?? 'bg-slate-100 text-slate-700',
              )}
            >
              {difficultyName}
            </span>
            {parentLabel ? (
              <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                {parentLabel}
              </span>
            ) : (
              <span className="rounded border border-dashed border-slate-300 px-2 py-0.5 text-[10px] font-bold uppercase italic text-slate-400">
                Chưa gán chương trình
              </span>
            )}
          </div>
          <div className="mb-3 text-sm font-medium leading-relaxed text-slate-800 md:text-base">
            <MathContent text={q.content} />
          </div>

          <button
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline"
          >
            <ChevronDown
              className={cn('h-3.5 w-3.5 transition-transform', expanded && 'rotate-180')}
            />
            {expanded ? 'Ẩn đáp án' : 'Xem đáp án / hướng dẫn giải'}
          </button>

          {expanded && (
            <div className="mt-3">
              {detail.isLoading && <p className="text-xs text-slate-400">Đang tải...</p>}
              {detail.data && typeCode !== 'essay' && (
                <AnswerPreview
                  typeCode={typeCode}
                  options={options}
                  correctAnswer={detail.data.correctAnswer}
                />
              )}
              {detail.data && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                  <p className="mb-1 text-xs font-bold text-emerald-700">Hướng dẫn giải</p>
                  <div className="text-sm text-emerald-800">
                    <MathContent text={detail.data.solution} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 justify-end border-slate-100 sm:w-10 sm:flex-col sm:border-l sm:pl-4">
          <Link
            href={`/teacher/questions/${q.id}/edit`}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
            title="Chỉnh sửa"
          >
            <Pencil className="h-[18px] w-[18px]" />
          </Link>
          <button
            onClick={() => duplicateMutation.mutate()}
            disabled={duplicateMutation.isPending}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
            title="Nhân bản"
          >
            <Copy className="h-[18px] w-[18px]" />
          </button>
          <button
            onClick={() => {
              if (confirm('Xóa câu hỏi này?')) deleteMutation.mutate();
            }}
            disabled={deleteMutation.isPending}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
            title="Xóa"
          >
            <Trash2 className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TeacherQuestionsPage() {
  const queryClient = useQueryClient();
  // Filter state survives navigating into a question's edit page and hitting
  // back (sessionStorage-backed) — see lib/use-session-state.ts.
  const [search, setSearch] = useSessionState('mv:filters:teacher-questions:search', '');
  const [chapterId, setChapterId] = useSessionState('mv:filters:teacher-questions:chapter', 'all');
  const [questionTypeId, setQuestionTypeId] = useSessionState('mv:filters:teacher-questions:type', 'all');
  const [difficultyLevelId, setDifficultyLevelId] = useSessionState(
    'mv:filters:teacher-questions:difficulty',
    'all',
  );
  const [page, setPage] = useSessionState('mv:filters:teacher-questions:page', 1);

  const questionTypes = useQuery({
    queryKey: ['lookups', 'question-types'],
    queryFn: () => apiClient.get<QuestionType[]>('/question-types'),
  });
  const difficultyLevels = useQuery({
    queryKey: ['lookups', 'difficulty-levels'],
    queryFn: () => apiClient.get<DifficultyLevel[]>('/difficulty-levels'),
  });
  const chapters = useQuery({
    queryKey: ['lookups', 'chapters'],
    queryFn: () => apiClient.get<Chapter[]>('/chapters'),
  });
  const textbookSets = useQuery({
    queryKey: ['lookups', 'textbook-sets'],
    queryFn: () => apiClient.get<TextbookSet[]>('/textbook-sets'),
  });
  const grades = useQuery({
    queryKey: ['lookups', 'grades'],
    queryFn: () => apiClient.get<Grade[]>('/grades'),
  });
  const topics = useQuery({
    queryKey: ['lookups', 'topics'],
    queryFn: () =>
      apiClient.get<{ id: number; name: string | null; topicGroupId: number }[]>('/topics'),
  });
  const topicGroups = useQuery({
    queryKey: ['lookups', 'topic-groups'],
    queryFn: () => apiClient.get<{ id: number; name: string | null }[]>('/topic-groups'),
  });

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

  const filterParams = {
    search: search || undefined,
    parentType: chapterId !== 'all' && chapterId !== 'unassigned' ? 'chapter' : undefined,
    parentId: chapterId !== 'all' && chapterId !== 'unassigned' ? Number(chapterId) : undefined,
    unassigned: chapterId === 'unassigned' ? true : undefined,
    questionTypeId: questionTypeId !== 'all' ? Number(questionTypeId) : undefined,
    difficultyLevelId: difficultyLevelId !== 'all' ? Number(difficultyLevelId) : undefined,
    page,
    limit: 10,
  };
  const questions = useQuery({
    queryKey: queryKeys.questions.list(filterParams),
    queryFn: () => {
      const qs = new URLSearchParams();
      qs.set('mine', 'true');
      if (filterParams.search) qs.set('search', filterParams.search);
      if (filterParams.parentType) qs.set('parentType', filterParams.parentType);
      if (filterParams.parentId) qs.set('parentId', String(filterParams.parentId));
      if (filterParams.unassigned) qs.set('unassigned', 'true');
      if (filterParams.questionTypeId)
        qs.set('questionTypeId', String(filterParams.questionTypeId));
      if (filterParams.difficultyLevelId)
        qs.set('difficultyLevelId', String(filterParams.difficultyLevelId));
      qs.set('page', String(filterParams.page));
      qs.set('limit', String(filterParams.limit));
      return apiClient.get<PaginatedResult<QuestionListItem>>(`/questions?${qs.toString()}`);
    },
  });

  const totalQuery = useQuery({
    queryKey: ['questions', 'stat-total', 'mine'],
    queryFn: () => apiClient.get<PaginatedResult<QuestionListItem>>('/questions?mine=true&limit=1'),
  });
  const mcTypeIds = (questionTypes.data ?? [])
    .filter((t) => MULTIPLE_CHOICE_CODES.includes(t.code))
    .map((t) => t.id);
  const mcCountQueries = useQueries({
    queries: mcTypeIds.map((id) => ({
      queryKey: ['questions', 'stat-type', 'mine', id],
      queryFn: () =>
        apiClient.get<PaginatedResult<QuestionListItem>>(
          `/questions?mine=true&questionTypeId=${id}&limit=1`,
        ),
      enabled: questionTypes.data !== undefined,
    })),
  });
  const mcCount = mcCountQueries.reduce((sum, q) => sum + (q.data?.meta.total ?? 0), 0);
  const totalCount = totalQuery.data?.meta.total ?? 0;
  const essayCount = Math.max(0, totalCount - mcCount);

  const examsQuery = useQuery({
    queryKey: ['exams', 'mine-for-count'],
    queryFn: () => apiClient.get<ExamSummary[]>('/exams?mine=true'),
  });
  const myExamsCount = examsQuery.data?.length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-800 md:text-3xl">
            Ngân hàng câu hỏi cá nhân
          </h1>
          <p className="mt-1 text-sm text-slate-500 md:mt-2">
            Quản lý kho dữ liệu câu hỏi của bạn để tạo bài tập và đề thi nhanh chóng.
          </p>
        </div>
        <Link
          href="/teacher/questions/new"
          className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700"
        >
          <PenLine className="h-[18px] w-[18px]" /> Thêm câu hỏi
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 md:text-xs">
              Tổng số câu
            </p>
            <p className="text-xl font-black text-slate-800">{totalCount}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <ListChecks className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 md:text-xs">
              Trắc nghiệm
            </p>
            <p className="text-xl font-black text-slate-800">{mcCount}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
            <PenLine className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 md:text-xs">
              Tự luận & Khác
            </p>
            <p className="text-xl font-black text-slate-800">{essayCount}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 md:text-xs">
              Đề thi đã tạo
            </p>
            <p className="text-xl font-black text-slate-800">{myExamsCount}</p>
          </div>
        </div>
      </div>

      <div className="flex w-full flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm lg:flex-row">
        <div className="relative w-full flex-1">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm kiếm nội dung câu hỏi..."
            className="w-full border-none bg-transparent px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-0"
          />
        </div>
        <div className="hidden h-6 w-px bg-slate-200 lg:block" />
        <div className="grid w-full grid-cols-3 gap-2 px-2 pb-2 lg:w-auto lg:pb-0">
          <select
            value={chapterId}
            onChange={(e) => {
              setChapterId(e.target.value);
              setPage(1);
            }}
            className="cursor-pointer border-none bg-transparent py-2 pl-2 pr-6 text-sm font-bold text-slate-700 outline-none focus:ring-0"
          >
            <option value="all">Tất cả Chương</option>
            <option value="unassigned">Chưa gán chương trình</option>
            {(textbookSets.data ?? []).map((ts) => (
              <optgroup key={ts.id} label={`${gradeById.get(ts.gradeId)?.name ?? ''} - ${ts.name}`}>
                {(chapters.data ?? [])
                  .filter((c) => c.textbookSetId === ts.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <select
            value={questionTypeId}
            onChange={(e) => {
              setQuestionTypeId(e.target.value);
              setPage(1);
            }}
            className="cursor-pointer border-none bg-transparent py-2 pl-2 pr-6 text-sm font-bold text-slate-700 outline-none focus:ring-0"
          >
            <option value="all">Loại câu hỏi</option>
            {(questionTypes.data ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {TYPE_BADGE[t.code]?.label ?? t.name}
              </option>
            ))}
          </select>
          <select
            value={difficultyLevelId}
            onChange={(e) => {
              setDifficultyLevelId(e.target.value);
              setPage(1);
            }}
            className="cursor-pointer border-none bg-transparent py-2 pl-2 pr-6 text-sm font-bold text-slate-700 outline-none focus:ring-0"
          >
            <option value="all">Tất cả mức độ</option>
            {(difficultyLevels.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {questions.isLoading && <p className="text-sm text-slate-400">Đang tải...</p>}
      {questions.data && questions.data.data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
          Chưa có câu hỏi nào phù hợp.
        </p>
      )}

      <div className="space-y-4">
        {questions.data?.data.map((q) => {
          const type = typeById.get(q.questionTypeId);
          const difficulty = difficultyById.get(q.difficultyLevelId);
          return (
            <QuestionCard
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
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 disabled:opacity-50"
          >
            <ChevronLeft className="h-[18px] w-[18px]" />
          </button>
          <span className="px-3 text-sm font-bold text-slate-600">
            Trang {questions.data.meta.page}/{questions.data.meta.totalPages}
          </span>
          <button
            disabled={page >= questions.data.meta.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 disabled:opacity-50"
          >
            <ChevronRight className="h-[18px] w-[18px]" />
          </button>
        </div>
      )}
    </div>
  );
}
