'use client';

import type {
  AssignmentSubmissionReview,
  AssignmentSubmissionSummary,
  AssignmentSummary,
} from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, MessageSquareText, Target } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { QuestionReviewCard } from '@/components/shared/answer-review';
import { ApiError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

export default function TeacherGradeSubmissionPage() {
  const params = useParams<{ id: string; submissionId: string }>();
  const assignmentId = Number(params.id);
  const submissionId = Number(params.submissionId);
  const router = useRouter();
  const queryClient = useQueryClient();

  const assignment = useQuery({
    queryKey: queryKeys.assignments.detail(assignmentId),
    queryFn: () => apiClient.get<AssignmentSummary>(`/assignments/${assignmentId}`),
  });

  const allSubmissions = useQuery({
    queryKey: ['assignments', assignmentId, 'submissions'],
    queryFn: () =>
      apiClient.get<AssignmentSubmissionSummary[]>(`/assignments/${assignmentId}/submissions`),
  });

  const review = useQuery({
    queryKey: ['assignment-submissions', submissionId, 'review'],
    queryFn: () =>
      apiClient.get<AssignmentSubmissionReview>(`/assignment-submissions/${submissionId}/review`),
  });

  const [manualScore, setManualScore] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!review.data) return;
    setManualScore(
      review.data.submission.manualScore !== null ? String(review.data.submission.manualScore) : '',
    );
    setFeedback(review.data.submission.teacherFeedback ?? '');
  }, [review.data]);

  const gradeMutation = useMutation({
    mutationFn: (nextId?: number) =>
      apiClient
        .patch(`/assignment-submissions/${submissionId}/grade`, {
          manualScore: Number(manualScore),
          teacherFeedback: feedback || undefined,
        })
        .then(() => nextId),
    onSuccess: (nextId) => {
      queryClient.invalidateQueries({ queryKey: ['assignments', assignmentId, 'submissions'] });
      queryClient.invalidateQueries({
        queryKey: ['assignment-submissions', submissionId, 'review'],
      });
      setError(null);
      if (nextId) router.push(`/teacher/assignments/${assignmentId}/grade/${nextId}`);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không lưu được điểm'),
  });

  const submissions = allSubmissions.data ?? [];
  const currentIndex = submissions.findIndex((s) => s.id === submissionId);
  const prevSubmission = currentIndex > 0 ? submissions[currentIndex - 1] : null;
  const nextSubmission =
    currentIndex >= 0 && currentIndex < submissions.length - 1
      ? submissions[currentIndex + 1]
      : null;
  const nextPending = submissions.find((s) => s.gradedAt === null && s.id !== submissionId);

  if (review.isLoading || assignment.isLoading)
    return <Loader />;
  if (!review.data) return <p className="text-sm text-red-600">Không tìm thấy bài nộp.</p>;

  const { submission, results } = review.data;
  const autoScore = submission.autoScore !== null ? Number(submission.autoScore) : 0;
  const previewTotal = manualScore ? autoScore + Number(manualScore) : autoScore;
  const gradedAutoCount = results.filter((r) => !r.isEssay).length;
  const correctCount = results.filter((r) => r.isCorrect).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
        <Link
          href={`/teacher/assignments/${assignmentId}`}
          className="flex items-center gap-1 transition-colors hover:text-indigo-600"
        >
          <ChevronLeft className="h-3 w-3" /> {assignment.data?.title ?? 'Bài tập'}
        </Link>
        <span className="text-slate-300">/</span>
        <span className="font-bold text-slate-800">
          {submission.student?.fullName ??
            submission.student?.email ??
            `HS #${submission.studentId}`}
        </span>
      </div>

      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <button
          disabled={!prevSubmission}
          onClick={() =>
            prevSubmission &&
            router.push(`/teacher/assignments/${assignmentId}/grade/${prevSubmission.id}`)
          }
          className="flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" /> HS trước
        </button>
        <span className="text-xs font-bold text-slate-400">
          {currentIndex >= 0 ? currentIndex + 1 : '—'}/{submissions.length}
        </span>
        <button
          disabled={!nextSubmission}
          onClick={() =>
            nextSubmission &&
            router.push(`/teacher/assignments/${assignmentId}/grade/${nextSubmission.id}`)
          }
          className="flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
        >
          HS tiếp <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {results.map((r, i) => (
            <QuestionReviewCard key={r.questionId} item={r} index={i} />
          ))}
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-24 space-y-4">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="mb-4 text-sm font-black uppercase tracking-wider text-slate-800">
                Bảng điểm tổng
              </h3>

              <div className="mb-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-blue-700/70">
                    <Target className="h-3 w-3" /> Tự động
                  </div>
                  <div className="mt-1 text-lg font-black text-blue-900">
                    {correctCount}/{gradedAutoCount} đúng
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Điểm tự động</div>
                  <div className="mt-1 text-lg font-black text-slate-800">
                    {autoScore.toFixed(1)}
                  </div>
                </div>
              </div>

              <label className="mb-1 block text-xs font-bold text-slate-500">
                Điểm phần tự luận (chấm tay)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                value={manualScore}
                onChange={(e) => setManualScore(e.target.value)}
                placeholder="0.0"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-bold text-slate-800 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />

              <div className="mt-4 rounded-xl bg-indigo-50 p-4 text-center">
                <div className="text-[10px] font-bold uppercase text-indigo-500">
                  Tổng điểm dự kiến
                </div>
                <div className="text-3xl font-black text-indigo-700">
                  {previewTotal.toFixed(1)}
                  <span className="text-sm font-medium text-indigo-400">/10</span>
                </div>
              </div>

              <label className="mb-1 mt-4 flex items-center gap-1.5 text-xs font-bold text-slate-500">
                <MessageSquareText className="h-3.5 w-3.5" /> Lời phê
              </label>
              <textarea
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                rows={3}
                placeholder="Nhận xét cho học sinh..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />

              {error && <p className="mt-2 text-xs text-red-600">{error}</p>}

              <div className="mt-4 flex flex-col gap-2">
                <button
                  onClick={() => gradeMutation.mutate(nextPending?.id)}
                  disabled={!manualScore || gradeMutation.isPending}
                  className={cn(
                    'w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700',
                    (!manualScore || gradeMutation.isPending) && 'opacity-60',
                  )}
                >
                  {gradeMutation.isPending
                    ? 'Đang lưu...'
                    : nextPending
                      ? 'Lưu & Chấm HS tiếp theo'
                      : 'Lưu điểm'}
                </button>
                <button
                  onClick={() => gradeMutation.mutate(undefined)}
                  disabled={!manualScore || gradeMutation.isPending}
                  className="w-full rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                >
                  Lưu và ở lại
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
