'use client';

import type { ExamSubmissionReview, ExamSummary } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { Clock3, ListChecks, Target } from 'lucide-react';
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

/** Per-question score breakdown for a graded exam submission — shared by the
 * exam-taking page (right after submit) and the standalone history deep-link
 * route (`/student/exams/review/[submissionId]`). */
export function ExamSubmissionReviewPanel({ submissionId }: { submissionId: number }) {
  const review = useQuery({
    queryKey: ['exam-submissions', submissionId, 'review'],
    queryFn: () => apiClient.get<ExamSubmissionReview>(`/exam-submissions/${submissionId}/review`),
  });

  const exam = useQuery({
    queryKey: ['exams', review.data?.submission.examId],
    queryFn: () => apiClient.get<ExamSummary>(`/exams/${review.data!.submission.examId}`),
    enabled: !!review.data,
  });

  if (review.isLoading) return <Loader />;
  if (!review.data) return null;

  const { submission, results, solutionRevealed } = review.data;
  const gradedCount = results.filter((r) => !r.isEssay).length;
  const correctCount = results.filter((r) => r.isCorrect).length;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="rounded-3xl border border-line bg-card p-6 shadow-sm md:p-8">
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            {exam.data && (
              <p className="text-xs font-bold uppercase tracking-wider text-accent-ink">
                {exam.data.title}
              </p>
            )}
            <h1 className="mt-1 text-xl font-black text-ink">Kết quả bài làm</h1>
            {submission.submittedAt && (
              <p className="mt-1 text-sm text-muted">
                Nộp lúc {new Date(submission.submittedAt).toLocaleString('vi-VN')}
              </p>
            )}
          </div>
          <div className={cn('text-5xl font-black', scoreColor(submission.score))}>
            {submission.score ?? '—'}
            <span className="text-lg font-medium text-muted">/10</span>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-5 sm:grid-cols-3">
          <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3">
            <ListChecks className="h-4 w-4 shrink-0 text-blue-600" />
            <div>
              <div className="text-[10px] font-bold uppercase text-blue-700/70">Đúng</div>
              <div className="text-sm font-black text-blue-900">
                {correctCount}/{gradedCount} câu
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
          {submission.timeSpentSeconds !== null && (
            <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 p-3">
              <Clock3 className="h-4 w-4 shrink-0 text-orange-500" />
              <div>
                <div className="text-[10px] font-bold uppercase text-orange-700/70">
                  Thời gian làm bài
                </div>
                <div className="text-sm font-black text-orange-900">
                  {Math.round(submission.timeSpentSeconds / 60)} phút
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {!solutionRevealed && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-700">
          Giáo viên chưa công khai lời giải cho đề này.
        </p>
      )}

      {results.map((r, i) => (
        <QuestionReviewCard key={r.questionId} item={r} index={i} />
      ))}
    </div>
  );
}
