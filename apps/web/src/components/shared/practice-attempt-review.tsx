'use client';

import type { PracticeAttemptReview, PracticeSetSummary } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { ListChecks, Target } from 'lucide-react';
import { QuestionReviewCard } from '@/components/shared/answer-review';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

function scoreColor(score: number | string | null) {
  const n = score === null ? null : Number(score);
  if (n === null) return 'text-muted';
  if (n >= 8) return 'text-emerald-600';
  if (n >= 5) return 'text-blue-600';
  return 'text-red-600';
}

/** Per-question breakdown of a past practice attempt — the "Chi tiết"
 * deep-link target from Lịch sử làm bài (`/student/practice/review/[attemptId]`).
 * Mirrors ExamSubmissionReviewPanel; practice has no essay/manual-grading
 * state since practice sets never accept essay questions. */
export function PracticeAttemptReviewPanel({ attemptId }: { attemptId: number }) {
  const review = useQuery({
    queryKey: ['practice-attempts', attemptId, 'review'],
    queryFn: () => apiClient.get<PracticeAttemptReview>(`/practice-attempts/${attemptId}/review`),
  });

  const practiceSet = useQuery({
    queryKey: ['practice-sets', review.data?.attempt.practiceSetId],
    queryFn: () =>
      apiClient.get<PracticeSetSummary>(`/practice-sets/${review.data!.attempt.practiceSetId}`),
    enabled: !!review.data,
  });

  if (review.isLoading) return <Loader />;
  if (!review.data) return null;

  const { attempt, results, useCustomPoints } = review.data;
  const correctCount = results.filter((r) => r.isCorrect).length;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <div className="rounded-3xl border border-line bg-card p-6 shadow-sm md:p-8">
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            {practiceSet.data && (
              <p className="text-xs font-bold uppercase tracking-wider text-accent-ink">
                {practiceSet.data.title ?? 'Bài luyện tập'}
              </p>
            )}
            <h1 className="mt-1 text-xl font-black text-ink">Kết quả bài luyện tập</h1>
            {attempt.submittedAt && (
              <p className="mt-1 text-sm text-muted">
                Nộp lúc {new Date(attempt.submittedAt).toLocaleString('vi-VN')}
              </p>
            )}
          </div>
          <div className={cn('text-5xl font-black', scoreColor(attempt.score))}>
            {attempt.score ?? '—'}
            <span className="text-lg font-medium text-muted">/10</span>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-5">
          <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3">
            <ListChecks className="h-4 w-4 shrink-0 text-blue-600" />
            <div>
              <div className="text-[10px] font-bold uppercase text-blue-700/70">Đúng</div>
              <div className="text-sm font-black text-blue-900">
                {correctCount}/{results.length} câu
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-purple-200 bg-purple-50 p-3">
            <Target className="h-4 w-4 shrink-0 text-purple-600" />
            <div>
              <div className="text-[10px] font-bold uppercase text-purple-700/70">Tổng số câu</div>
              <div className="text-sm font-black text-purple-900">{results.length} câu</div>
            </div>
          </div>
        </div>
      </div>

      {results.map((r, i) => (
        <div key={r.questionId} className="flex flex-col gap-1.5">
          {useCustomPoints && r.points !== null && (
            <span className="self-end rounded-full bg-indigo-50 px-3 py-1 text-xs font-black text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400">
              {r.points.toFixed(2)} điểm{r.isCorrect ? '' : ' (chưa đạt)'}
            </span>
          )}
          <QuestionReviewCard item={r} index={i} />
        </div>
      ))}
    </div>
  );
}
