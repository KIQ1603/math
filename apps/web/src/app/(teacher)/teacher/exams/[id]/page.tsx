'use client';

import type {
  ExamSubmissionReview,
  ExamSubmissionSummary,
  ExamSummary,
  SafeQuestion,
} from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ChevronLeft, Shuffle, Trash2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { MathContent } from '@/components/shared/math-content';
import { QuestionImportPanel } from '@/components/shared/question-import-panel';
import { ApiError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

const STATUS_STYLE: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-500',
  published: 'bg-emerald-50 text-emerald-600',
  closed: 'bg-amber-50 text-amber-600',
};
const STATUS_LABEL: Record<string, string> = {
  draft: 'Nháp',
  published: 'Đã công bố',
  closed: 'Đã đóng',
};

const fieldClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm text-slate-800 outline-none transition-colors focus:border-indigo-500 focus:bg-white focus:ring-1 focus:ring-indigo-500';

/** Lets the teacher turn on per-student random sampling from the exam's own
 * question pool, instead of every student getting the identical fixed set. */
function RandomSettings({ examId, exam }: { examId: number; exam: ExamSummary }) {
  const queryClient = useQueryClient();
  const [isRandom, setIsRandom] = useState(exam.isRandom);
  const [randomQuestionCount, setRandomQuestionCount] = useState(
    exam.randomQuestionCount != null ? String(exam.randomQuestionCount) : '',
  );
  const [maxAttempts, setMaxAttempts] = useState(exam.maxAttempts != null ? String(exam.maxAttempts) : '');
  const [scoreMode, setScoreMode] = useState(exam.scoreMode);
  const [showSolution, setShowSolution] = useState(exam.showSolution);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiClient.patch(`/exams/${examId}`, {
        isRandom,
        randomQuestionCount: isRandom && randomQuestionCount ? Number(randomQuestionCount) : null,
        maxAttempts: maxAttempts ? Number(maxAttempts) : null,
        scoreMode,
        showSolution,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.exams.detail(examId) }),
  });

  const dirty =
    isRandom !== exam.isRandom ||
    (isRandom ? randomQuestionCount !== String(exam.randomQuestionCount ?? '') : false) ||
    maxAttempts !== (exam.maxAttempts != null ? String(exam.maxAttempts) : '') ||
    scoreMode !== exam.scoreMode ||
    showSolution !== exam.showSolution;

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-800">
        <Shuffle className="h-[18px] w-[18px] text-indigo-600" /> Cách chọn câu hỏi
      </h2>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={isRandom}
          onChange={(e) => setIsRandom(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        Bốc ngẫu nhiên cho mỗi học sinh
      </label>
      {isRandom && (
        <div className="mt-3 flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-500">
            Số câu mỗi học sinh (để trống = dùng cả danh sách câu hỏi bên dưới)
          </label>
          <input
            type="number"
            min={1}
            value={randomQuestionCount}
            onChange={(e) => setRandomQuestionCount(e.target.value)}
            placeholder="VD: 10 trong tổng số câu đã nhập"
            className={cn(fieldClass, 'max-w-xs')}
          />
        </div>
      )}
      <div className="mt-4 flex flex-col gap-1.5">
        <label className="text-xs font-medium text-slate-500">
          Số lần làm tối đa (để trống = không giới hạn)
        </label>
        <input
          type="number"
          min={1}
          value={maxAttempts}
          onChange={(e) => setMaxAttempts(e.target.value)}
          placeholder="VD: 1"
          className={cn(fieldClass, 'max-w-xs')}
        />
      </div>
      {maxAttempts !== '1' && (
        <div className="mt-3 flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-500">
            Cách tính điểm khi làm nhiều lần
          </label>
          <select
            value={scoreMode}
            onChange={(e) => setScoreMode(e.target.value as 'latest' | 'highest')}
            className={cn(fieldClass, 'max-w-xs')}
          >
            <option value="latest">Lấy điểm lần làm gần nhất</option>
            <option value="highest">Lấy điểm cao nhất trong các lần làm</option>
          </select>
        </div>
      )}
      <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={showSolution}
          onChange={(e) => setShowSolution(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        Công khai lời giải cho học sinh
      </label>
      <p className="mt-1 text-xs text-slate-400">
        Chỉ bật sau khi hết hạn làm bài để tránh học sinh làm trước lộ đáp án cho học sinh làm sau.
      </p>
      {dirty && (
        <button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          {saveMutation.isPending ? 'Đang lưu...' : 'Lưu'}
        </button>
      )}
    </div>
  );
}

function PoolManager({ examId }: { examId: number }) {
  const queryClient = useQueryClient();

  const pool = useQuery({
    queryKey: ['exams', examId, 'pool'],
    queryFn: () => apiClient.get<SafeQuestion[]>(`/exams/${examId}/pool`),
  });
  const detachMutation = useMutation({
    mutationFn: (linkId: number) => apiClient.delete(`/exams/${examId}/pool/${linkId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exams', examId, 'pool'] }),
  });

  async function attachQuestion(questionId: number) {
    await apiClient.post(`/exams/${examId}/pool`, { questionId });
    await queryClient.invalidateQueries({ queryKey: ['exams', examId, 'pool'] });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-sm font-black uppercase tracking-wider text-slate-800">
          Danh sách câu hỏi ({pool.data?.length ?? 0})
        </h2>
        <div className="flex flex-col gap-2">
          {pool.data?.map((q) => (
            <div
              key={q.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
            >
              <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                <MathContent text={q.content} />
              </span>
              <span className="shrink-0 rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                {q.questionType.name}
              </span>
              <button
                onClick={() => q.linkId && detachMutation.mutate(q.linkId)}
                aria-label="Gỡ câu hỏi"
                className="shrink-0 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          {pool.data?.length === 0 && (
            <p className="text-sm text-slate-400">Chưa có câu hỏi nào.</p>
          )}
        </div>
      </div>

      <QuestionImportPanel
        excludeIds={pool.data?.map((q) => q.id) ?? []}
        attachQuestion={attachQuestion}
      />
    </div>
  );
}

function SubmissionRow({
  submission,
  examId,
}: {
  submission: ExamSubmissionSummary;
  examId: number;
}) {
  const queryClient = useQueryClient();
  const [showReview, setShowReview] = useState(false);
  const [manualScores, setManualScores] = useState<Record<number, string>>({});

  const review = useQuery({
    queryKey: ['exam-submissions', submission.id, 'review'],
    queryFn: () => apiClient.get<ExamSubmissionReview>(`/exam-submissions/${submission.id}/review`),
    enabled: showReview,
  });

  const gradeMutation = useMutation({
    mutationFn: () =>
      apiClient.patch(`/exam-submissions/${submission.id}/grade-essay`, {
        manualScores: Object.fromEntries(
          Object.entries(manualScores).map(([k, v]) => [k, Number(v)]),
        ),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exam-submissions', submission.id, 'review'] });
      queryClient.invalidateQueries({ queryKey: ['exams', examId, 'submissions'] });
    },
  });

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <button
        className="flex w-full items-center justify-between text-left"
        onClick={() => setShowReview((v) => !v)}
      >
        <span className="font-bold text-slate-800">Học sinh #{submission.studentId}</span>
        <span
          className={cn(
            'rounded-full px-2.5 py-1 text-[10px] font-bold uppercase',
            submission.score !== null
              ? 'bg-emerald-50 text-emerald-600'
              : 'bg-amber-50 text-amber-600',
          )}
        >
          {submission.score !== null ? `Điểm: ${submission.score}` : submission.status}
        </span>
      </button>
      {showReview && review.data && (
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4">
          {review.data.results.map((r) => (
            <div key={r.questionId} className="text-sm">
              <div className="font-medium text-slate-800">
                <MathContent text={r.content} />
              </div>
              {r.isEssay ? (
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-slate-500">Điểm ({r.pointsPerQuestion} tối đa):</span>
                  <input
                    type="number"
                    step="0.1"
                    className={cn(fieldClass, 'w-24')}
                    defaultValue={r.manualScore ?? ''}
                    onChange={(e) =>
                      setManualScores((prev) => ({ ...prev, [r.questionId]: e.target.value }))
                    }
                  />
                </div>
              ) : (
                <div
                  className={cn(
                    'mt-1 flex items-center gap-1 text-xs font-bold',
                    r.isCorrect ? 'text-emerald-600' : 'text-red-600',
                  )}
                >
                  {r.isCorrect ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  {r.isCorrect ? 'Đúng' : 'Sai'}
                </div>
              )}
            </div>
          ))}
          {review.data.results.some((r) => r.isEssay) && (
            <button
              onClick={() => gradeMutation.mutate()}
              disabled={gradeMutation.isPending}
              className="w-fit rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60"
            >
              Lưu điểm tự luận
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function TeacherExamManagePage() {
  const params = useParams<{ id: string }>();
  const examId = Number(params.id);
  const queryClient = useQueryClient();
  const [publishError, setPublishError] = useState<string | null>(null);

  const exam = useQuery({
    queryKey: queryKeys.exams.detail(examId),
    queryFn: () => apiClient.get<ExamSummary>(`/exams/${examId}`),
  });

  const submissions = useQuery({
    queryKey: ['exams', examId, 'submissions'],
    queryFn: () => apiClient.get<ExamSubmissionSummary[]>(`/exams/${examId}/submissions`),
    enabled: exam.data?.status !== 'draft',
  });

  const statusMutation = useMutation({
    mutationFn: (status: 'draft' | 'published' | 'closed') =>
      apiClient.patch(`/exams/${examId}/status`, { status }),
    onSuccess: () => {
      setPublishError(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.detail(examId) });
    },
    onError: (err) =>
      setPublishError(err instanceof ApiError ? err.message : 'Không công bố được đề'),
  });

  const revealMutation = useMutation({
    mutationFn: () =>
      apiClient.patch(`/exams/${examId}/show-result`, { showResultImmediately: true }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.exams.detail(examId) }),
  });

  if (exam.isLoading) return <Loader />;
  if (!exam.data) return <p className="text-sm text-red-600">Không tìm thấy đề thi.</p>;
  const data = exam.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
        <Link
          href="/teacher/exams"
          className="flex items-center gap-1 transition-colors hover:text-indigo-600"
        >
          <ChevronLeft className="h-3 w-3" /> Đề thi
        </Link>
        <span className="text-slate-300">/</span>
        <span className="font-bold text-slate-800">{data.title}</span>
      </div>

      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <span
            className={cn(
              'mb-2 inline-block rounded-full px-2.5 py-1 text-[10px] font-bold uppercase',
              STATUS_STYLE[data.status],
            )}
          >
            {STATUS_LABEL[data.status]}
          </span>
          <h1 className="text-xl font-black text-slate-800 md:text-2xl">{data.title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {data.status === 'draft' && (
            <button
              onClick={() => statusMutation.mutate('published')}
              disabled={statusMutation.isPending}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60"
            >
              Công bố đề
            </button>
          )}
          {data.status === 'published' && (
            <button
              onClick={() => statusMutation.mutate('closed')}
              disabled={statusMutation.isPending}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 shadow-sm transition-colors hover:bg-slate-50"
            >
              Đóng đề
            </button>
          )}
          {!data.showResultImmediately && data.status !== 'draft' && (
            <button
              onClick={() => revealMutation.mutate()}
              disabled={revealMutation.isPending}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 shadow-sm transition-colors hover:bg-slate-50"
            >
              Công bố kết quả cho học sinh
            </button>
          )}
        </div>
      </div>
      {publishError && <p className="text-sm text-red-600">{publishError}</p>}

      <RandomSettings examId={examId} exam={data} />
      <PoolManager examId={examId} />

      {data.status !== 'draft' && (
        <div>
          <h2 className="mb-3 text-sm font-black uppercase tracking-wider text-slate-800">
            Bài làm ({submissions.data?.length ?? 0})
          </h2>
          <div className="flex flex-col gap-3">
            {submissions.data?.map((s) => (
              <SubmissionRow key={s.id} submission={s} examId={examId} />
            ))}
            {submissions.data?.length === 0 && (
              <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
                Chưa có học sinh làm bài.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
