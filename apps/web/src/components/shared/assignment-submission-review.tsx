'use client';

import type { AssignmentSubmissionReview, AssignmentSummary } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { ListChecks, MessageSquareText, Target } from 'lucide-react';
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

/** Per-question breakdown of a past assignment submission — the "Chi tiết"
 * deep-link target from Lịch sử làm bài (`/student/assignments/review/[submissionId]`).
 * Manual grading for assignments is holistic (one final score + one comment
 * for the whole submission, not per-question like exams), so this only shows
 * a real per-question correctness for auto-graded types — essay questions
 * show the student's answer with no fabricated per-question score. */
export function AssignmentSubmissionReviewPanel({ submissionId }: { submissionId: number }) {
  const review = useQuery({
    queryKey: ['assignment-submissions', submissionId, 'review'],
    queryFn: () =>
      apiClient.get<AssignmentSubmissionReview>(`/assignment-submissions/${submissionId}/review`),
  });

  const assignment = useQuery({
    queryKey: ['assignments', review.data?.submission.assignmentId],
    queryFn: () =>
      apiClient.get<AssignmentSummary>(`/assignments/${review.data!.submission.assignmentId}`),
    enabled: !!review.data,
  });
  if (review.isLoading) return <Loader />;
  if (!review.data) return null;

  const { submission, results, solutionRevealed } = review.data;
  const gradedAutoCount = results.filter((r) => !r.isEssay).length;
  const correctCount = results.filter((r) => r.isCorrect).length;
  const isGraded = submission.gradedAt !== null;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="rounded-3xl border border-line bg-card p-6 shadow-sm md:p-8">
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            {assignment.data && (
              <p className="text-xs font-bold uppercase tracking-wider text-accent-ink">
                {assignment.data.title}
              </p>
            )}
            <h1 className="mt-1 text-xl font-black text-ink">Kết quả bài tập</h1>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              {submission.submittedAt && (
                <p className="text-sm text-muted">
                  Nộp lúc {new Date(submission.submittedAt).toLocaleString('vi-VN')}
                </p>
              )}
              {submission.isLate && (
                <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-bold text-red-600">
                  Nộp muộn
                </span>
              )}
            </div>
          </div>
          {isGraded ? (
            <div className={cn('text-5xl font-black', scoreColor(submission.finalScore))}>
              {submission.finalScore ?? '—'}
              <span className="text-lg font-medium text-muted">/10</span>
            </div>
          ) : (
            <span className="rounded-full bg-amber-500/10 px-4 py-2 text-sm font-bold text-amber-600">
              Đang chờ giáo viên chấm
            </span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-5">
          <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3">
            <ListChecks className="h-4 w-4 shrink-0 text-blue-600" />
            <div>
              <div className="text-[10px] font-bold uppercase text-blue-700/70">
                Đúng (tự động chấm)
              </div>
              <div className="text-sm font-black text-blue-900">
                {correctCount}/{gradedAutoCount} câu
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

        {submission.teacherFeedback && (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-line bg-bg2 p-4">
            <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-accent-ink" />
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-muted">
                Lời phê của giáo viên
              </div>
              <p className="mt-1 text-sm text-ink">{submission.teacherFeedback}</p>
            </div>
          </div>
        )}
      </div>

      {!solutionRevealed && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-700">
          Giáo viên chưa công khai lời giải cho bài tập này.
        </p>
      )}

      {results.map((r, i) => (
        <QuestionReviewCard key={r.questionId} item={r} index={i} />
      ))}
    </div>
  );
}
