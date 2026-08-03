'use client';

import type { ClassSummary, ExamSubmissionSummary, ExamSummary, SafeQuestion } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, History, ShieldAlert, Timer, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ExamSubmissionReviewPanel } from '@/components/shared/exam-submission-review';
import { type AnswerValue } from '@/components/shared/question-answer-input';
import { QuestionTakingShell } from '@/components/shared/question-taking-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ApiError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';

interface StartResponse {
  submission: { id: number };
  questions: SafeQuestion[];
  deadline: string | null;
}

function scoreOf(s: ExamSubmissionSummary): number | null {
  return s.score === null ? null : Number(s.score);
}

function useCountdown(deadline: string | null) {
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  useEffect(() => {
    if (!deadline) return;
    const tick = () =>
      setRemainingSeconds(
        Math.max(0, Math.floor((new Date(deadline).getTime() - Date.now()) / 1000)),
      );
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [deadline]);
  if (remainingSeconds === null) return { label: null, seconds: null };
  const m = Math.floor(remainingSeconds / 60);
  const s = remainingSeconds % 60;
  return { label: `${m}:${String(s).padStart(2, '0')}`, seconds: remainingSeconds };
}

function TakingExam({
  examId,
  submissionId,
  examTitle,
  questions,
  deadline,
  onSubmitted,
}: {
  examId: number;
  submissionId: number;
  examTitle: string;
  questions: SafeQuestion[];
  deadline: string | null;
  onSubmitted: () => void;
}) {
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState<Record<number, AnswerValue>>({});
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [submitError, setSubmitError] = useState<string | null>(null);
  const countdown = useCountdown(deadline);

  const submitMutation = useMutation({
    mutationFn: () => apiClient.post(`/exam-submissions/${submissionId}/submit`, { answers }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['exams', examId, 'submissions', 'mine'] });
      onSubmitted();
    },
    onError: (err) => setSubmitError(err instanceof ApiError ? err.message : 'Không nộp được bài'),
  });

  function toggleFlag(questionId: number) {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  }

  return (
    <QuestionTakingShell
      title={examTitle}
      subtitle="Đề thi"
      questions={questions}
      answers={answers}
      onAnswerChange={(questionId, value) =>
        setAnswers((prev) => ({ ...prev, [questionId]: value }))
      }
      flagged={flagged}
      onToggleFlag={toggleFlag}
      onSubmit={() => {
        setSubmitError(null);
        submitMutation.mutate();
      }}
      submitting={submitMutation.isPending}
      submitError={submitError}
      timerLabel={countdown.label}
      timerDanger={countdown.seconds !== null && countdown.seconds < 300}
      antiCheat
    />
  );
}

/** Shared card shell for every non-taking state (fresh, in-progress, done) —
 * category badge + title + decorative corner, styled after templateUI's
 * start-exam.html. `backHref`, when given, renders a "Quay lại" link above
 * the card (the popup omits it, relying on its own close button instead). */
function BriefingCard({
  categoryLabel,
  title,
  premium,
  backHref,
  children,
}: {
  categoryLabel: string;
  title: string;
  premium?: boolean;
  backHref?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      {backHref && (
        <Link
          href={backHref}
          className="flex w-fit items-center gap-1 text-xs font-medium text-muted transition-colors hover:text-accent-ink"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Quay lại Đề thi
        </Link>
      )}
      <div className="relative space-y-6 overflow-hidden rounded-3xl border border-line bg-card p-6 shadow-sm md:p-8">
        <div className="pointer-events-none absolute right-0 top-0 h-32 w-32 rounded-bl-full bg-accent/5" />
        <div className="relative z-10 max-w-[85%] space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block rounded-md bg-accent/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">
              {categoryLabel}
            </span>
            {premium && <Badge variant="warning">Premium</Badge>}
          </div>
          <h1 className="text-xl font-black leading-tight tracking-tight text-ink md:text-2xl">
            {title}
          </h1>
        </div>
        <div className="relative z-10 space-y-6">{children}</div>
      </div>
    </div>
  );
}

/** Full exam "take it" flow: briefing (with attempts-used/remaining/best
 * score, mirroring templateUI's start-exam.html), continue-in-progress,
 * post-submit result, then the actual timed taking screen. Shared by the
 * standalone `/student/exams/[id]` route and the popup opened from list
 * pages (`useTakeFlow().openExam(id)`). `backHref` is only meaningful for
 * the standalone page — the popup relies on its own close button instead. */
export function ExamFlow({ examId, backHref }: { examId: number; backHref?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState<StartResponse | null>(null);

  const exam = useQuery({
    queryKey: queryKeys.exams.detail(examId),
    queryFn: () => apiClient.get<ExamSummary>(`/exams/${examId}`),
  });

  const mySubmissions = useQuery({
    queryKey: ['exams', examId, 'submissions', 'mine'],
    queryFn: () => apiClient.get<ExamSubmissionSummary[]>(`/exams/${examId}/submissions/mine`),
  });

  const klass = useQuery({
    queryKey: ['classes', exam.data?.classId],
    queryFn: () => apiClient.get<ClassSummary>(`/classes/${exam.data!.classId}`),
    enabled: !!exam.data?.classId,
  });

  const startMutation = useMutation({
    mutationFn: () => apiClient.post<StartResponse>(`/exams/${examId}/start`),
    onSuccess: (data) => setStarted(data),
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không bắt đầu được'),
  });

  if (exam.isLoading || mySubmissions.isLoading)
    return <p className="text-sm text-muted">Đang tải...</p>;
  if (!exam.data) return <p className="text-sm text-red-600">Không tìm thấy đề thi.</p>;

  if (started) {
    return (
      <TakingExam
        examId={examId}
        submissionId={started.submission.id}
        examTitle={exam.data.title}
        questions={started.questions}
        deadline={started.deadline}
        onSubmitted={() => setStarted(null)}
      />
    );
  }

  const categoryLabel = exam.data.scope === 'library' ? 'Kho đề chung' : (klass.data?.name ?? 'Đề thi');

  const submissions = mySubmissions.data ?? [];
  const latestSubmission = submissions[0];
  const attemptsUsed = submissions.length;
  const attemptsRemaining =
    exam.data.maxAttempts == null ? null : Math.max(0, exam.data.maxAttempts - attemptsUsed);
  const bestScore = submissions.reduce<number | null>((best, s) => {
    const v = scoreOf(s);
    if (v === null) return best;
    return best === null ? v : Math.max(best, v);
  }, null);
  const exhausted = exam.data.maxAttempts != null && attemptsUsed >= exam.data.maxAttempts;
  const canRetake = exam.data.status === 'published' && !exhausted;

  const attemptsNote = attemptsUsed > 0 && (
    <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
      <History className="h-3.5 w-3.5" />
      Bạn đã làm đề này <span className="font-bold text-ink">{attemptsUsed} lần</span>
      {exam.data.maxAttempts != null && (
        <>
          {' '}
          (còn <span className="font-bold text-ink">{attemptsRemaining} lượt</span>)
        </>
      )}
      {bestScore !== null && (
        <>
          . Điểm cao nhất hiện tại:{' '}
          <span className="flex items-center gap-0.5 font-bold text-emerald-600">
            <Trophy className="h-3.5 w-3.5" /> {bestScore} điểm
          </span>
        </>
      )}
    </p>
  );

  if (latestSubmission && latestSubmission.status !== 'in_progress') {
    const retakeButton = canRetake && (
      <Button onClick={() => startMutation.mutate()} disabled={startMutation.isPending} size="lg">
        {startMutation.isPending ? 'Đang bắt đầu...' : 'Làm lại đề'}
      </Button>
    );
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <BriefingCard categoryLabel={categoryLabel} title={exam.data.title} backHref={backHref}>
          {!exam.data.showResultImmediately ? (
            <Badge variant="warning" className="w-fit">
              Đã nộp bài — chờ giáo viên công bố kết quả
            </Badge>
          ) : (
            <div className="rounded-2xl border border-line bg-bg2 p-1">
              <ExamSubmissionReviewPanel submissionId={latestSubmission.id} />
            </div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          {exhausted && (
            <Badge variant="muted" className="w-fit">
              Bạn đã dùng hết số lượt làm cho phép
            </Badge>
          )}
          {retakeButton}
        </BriefingCard>
        {attemptsNote}
      </div>
    );
  }

  if (latestSubmission && latestSubmission.status === 'in_progress') {
    return (
      <BriefingCard categoryLabel={categoryLabel} title={exam.data.title} backHref={backHref}>
        <p className="text-sm text-muted">Bạn đang làm dở đề thi này.</p>
        <Button
          size="lg"
          onClick={async () => {
            const content = await apiClient.get<StartResponse>(
              `/exam-submissions/${latestSubmission.id}/content`,
            );
            setStarted({
              submission: { id: latestSubmission.id },
              questions: content.questions,
              deadline: content.deadline,
            });
          }}
        >
          Tiếp tục làm bài
        </Button>
      </BriefingCard>
    );
  }

  const now = Date.now();
  const notYetOpen = exam.data.startTime ? now < new Date(exam.data.startTime).getTime() : false;
  const expired = exam.data.endTime ? now > new Date(exam.data.endTime).getTime() : false;
  const locked = notYetOpen || expired || exam.data.status !== 'published';

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <BriefingCard
        categoryLabel={categoryLabel}
        title={exam.data.title}
        premium={exam.data.scope === 'library' && exam.data.isPremium}
        backHref={backHref}
      >
        {exam.data.description && <p className="text-sm text-muted">{exam.data.description}</p>}

        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-line bg-bg2 p-4 text-center transition-all hover:border-blue-100 hover:bg-blue-50/30">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600 shadow-sm">
              <Timer className="h-[18px] w-[18px]" />
            </div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Thời gian</p>
            <p className="mt-0.5 text-lg font-black text-ink">{exam.data.durationMinutes} phút</p>
          </div>
          {exam.data.startTime && (
            <div className="rounded-2xl border border-line bg-bg2 p-4 text-center transition-all hover:border-purple-100 hover:bg-purple-50/30">
              <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-purple-600 shadow-sm">
                <Timer className="h-[18px] w-[18px]" />
              </div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Mở từ</p>
              <p className="mt-0.5 text-xs font-bold text-ink">
                {new Date(exam.data.startTime).toLocaleString('vi-VN')}
              </p>
            </div>
          )}
          {exam.data.endTime && (
            <div className="rounded-2xl border border-line bg-bg2 p-4 text-center transition-all hover:border-emerald-100 hover:bg-emerald-50/30">
              <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 shadow-sm">
                <Timer className="h-[18px] w-[18px]" />
              </div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Đóng lúc</p>
              <p className={cn('mt-0.5 text-xs font-bold', expired ? 'text-red-600' : 'text-ink')}>
                {new Date(exam.data.endTime).toLocaleString('vi-VN')}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-line bg-bg2/60 p-4 md:p-5">
          <h4 className="flex items-center gap-2 text-sm font-bold text-ink">
            <ShieldAlert className="h-[18px] w-[18px] text-amber-500" /> Lưu ý trước khi vào phòng
            thi
          </h4>
          <ul className="list-disc space-y-1.5 pl-5 text-xs text-muted marker:text-accent-ink md:text-sm">
            <li>
              Hệ thống giám sát <b className="text-ink">Anti-cheat</b> sẽ kích hoạt (cảnh báo nếu
              thoát trình duyệt hoặc chuyển tab).
            </li>
            <li>Bài làm tự động nộp khi hết thời gian đếm ngược.</li>
            <li>Điểm số sẽ được đồng bộ vào bảng theo dõi tiến độ học tập cá nhân.</li>
          </ul>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {expired ? (
          <Badge variant="destructive" className="w-fit">
            Đã hết hạn làm bài
          </Badge>
        ) : notYetOpen ? (
          <Badge variant="warning" className="w-fit">
            Chưa tới giờ mở đề
          </Badge>
        ) : (
          <Button
            size="lg"
            className="w-full sm:w-auto"
            onClick={() => startMutation.mutate()}
            disabled={startMutation.isPending || locked}
          >
            {startMutation.isPending ? 'Đang bắt đầu...' : 'Bắt đầu làm bài ngay'}
          </Button>
        )}
      </BriefingCard>
      {attemptsNote}
    </div>
  );
}
