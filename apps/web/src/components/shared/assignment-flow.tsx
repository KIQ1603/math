'use client';

import type {
  AssignmentSubmissionSummary,
  AssignmentSummary,
  ClassSummary,
  SafeQuestion,
} from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, History, ListChecks, ShieldAlert, Timer, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { DIFFICULTY_BADGE } from '@/components/shared/question-answer-input';
import { type AnswerValue } from '@/components/shared/question-answer-input';
import { QuestionTakingShell } from '@/components/shared/question-taking-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ApiError, apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { clearDraft, useDeadline, useDraft } from '@/lib/use-draft';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

function scoreOf(s: AssignmentSubmissionSummary): number | null {
  const v = s.finalScore ?? s.autoScore;
  return v === null ? null : Number(v);
}

const DIFFICULTY_ORDER = ['nhan_biet', 'thong_hieu', 'van_dung', 'van_dung_cao'];

function TakingAssignment({
  assignmentId,
  title,
  dueDate,
  durationMinutes,
  attemptNumber,
  questions,
  onSubmitted,
}: {
  assignmentId: number;
  title: string;
  dueDate: string | null;
  durationMinutes: number | null;
  attemptNumber: number;
  questions: SafeQuestion[];
  onSubmitted: () => void;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const draftKey = `mv:draft:assignment:${user?.id}:${assignmentId}:${attemptNumber}`;
  const [answers, setAnswers, savedAt] = useDraft<Record<number, AnswerValue>>(draftKey, () => ({}));
  // Kept with the draft so leaving and coming back doesn't restart the clock.
  const [startedAt] = useDraft(`${draftKey}:startedAt`, () => Date.now());
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [submitError, setSubmitError] = useState<string | null>(null);

  const submitMutation = useMutation({
    mutationFn: () => apiClient.post(`/assignments/${assignmentId}/submissions`, { answers }),
    onSuccess: async () => {
      clearDraft(draftKey, `${draftKey}:startedAt`);
      await queryClient.invalidateQueries({
        queryKey: ['assignments', assignmentId, 'submissions', 'mine'],
      });
      onSubmitted();
    },
    onError: (err) => setSubmitError(err instanceof ApiError ? err.message : 'Không nộp được bài'),
  });

  const countdown = useDeadline(
    durationMinutes ? startedAt + durationMinutes * 60_000 : null,
    () => submitMutation.mutate(),
  );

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
      title={title}
      subtitle={dueDate ? `Hạn nộp: ${new Date(dueDate).toLocaleString('vi-VN')}` : 'Bài tập'}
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
      timerDanger={countdown.seconds !== null && countdown.seconds < 60}
      timerWarning={countdown.seconds !== null && countdown.seconds < 300}
      draftSavedAt={savedAt}
    />
  );
}

/** Pre-start / post-submit briefing screen, styled after templateUI's
 * start-exam.html: category badge, stat cards, a difficulty matrix, a notes
 * box, and an attempts/best-score footer note. Used both as the standalone
 * `/student/assignments/[id]` page body and inside the popup opened from
 * list pages — same component either way, so the two never drift apart.
 * `backHref`, when given, renders a "Quay lại" link (the popup omits it,
 * relying on its own close button instead). */
function AssignmentBriefing({
  assignment,
  classDisplayName,
  questions,
  submissions,
  backHref,
  onSubmitted,
}: {
  assignment: AssignmentSummary;
  classDisplayName: string | null;
  questions: SafeQuestion[];
  submissions: AssignmentSubmissionSummary[];
  backHref?: string;
  onSubmitted: () => void;
}) {
  const [started, setStarted] = useState(false);
  const overdue = assignment.dueDate ? Date.now() > new Date(assignment.dueDate).getTime() : false;
  const locked = overdue && !assignment.allowLateSubmit;

  const attemptsUsed = submissions.length;
  const attemptsRemaining =
    assignment.maxAttempts == null ? null : Math.max(0, assignment.maxAttempts - attemptsUsed);
  const bestScore = submissions.reduce<number | null>((best, s) => {
    const v = scoreOf(s);
    if (v === null) return best;
    return best === null ? v : Math.max(best, v);
  }, null);
  const latest = submissions[0] ?? null;
  const displayed =
    assignment.scoreMode === 'highest'
      ? submissions.reduce<AssignmentSubmissionSummary | null>((best, s) => {
          if (!best) return s;
          const bv = scoreOf(best);
          const sv = scoreOf(s);
          if (sv === null) return best;
          if (bv === null) return s;
          return sv > bv ? s : best;
        }, null)
      : latest;

  const exhausted = assignment.maxAttempts != null && attemptsUsed >= assignment.maxAttempts;
  const canStart = !locked && !exhausted;

  if (started) {
    return (
      <TakingAssignment
        assignmentId={assignment.id}
        title={assignment.title}
        dueDate={assignment.dueDate}
        durationMinutes={assignment.durationMinutes ?? null}
        attemptNumber={attemptsUsed + 1}
        questions={questions}
        onSubmitted={onSubmitted}
      />
    );
  }

  const matrix = DIFFICULTY_ORDER.map((code) => ({
    code,
    count: questions.filter((q) => q.difficultyLevel.code === code).length,
  })).filter((m) => m.count > 0);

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
          <span className="inline-block rounded-md bg-accent/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">
            {classDisplayName ?? 'Bài tập'}
          </span>
          <h1 className="text-xl font-black leading-tight tracking-tight text-ink md:text-2xl">
            {assignment.title}
          </h1>
          {assignment.description && (
            <p className="text-xs text-muted md:text-sm">{assignment.description}</p>
          )}
        </div>

        {displayed && (
          <div className="relative z-10 rounded-2xl border border-line bg-bg2 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={displayed.gradedAt ? 'success' : 'warning'}>
                {displayed.gradedAt ? `Điểm: ${scoreOf(displayed)}` : 'Đang chờ chấm câu tự luận'}
              </Badge>
              {displayed.isLate && <Badge variant="destructive">Nộp muộn</Badge>}
              {assignment.scoreMode === 'highest' && (
                <span className="text-xs font-medium text-muted">
                  (điểm cao nhất trong các lượt)
                </span>
              )}
            </div>
            {displayed.teacherFeedback && (
              <p className="mt-3 text-sm text-muted">Nhận xét: {displayed.teacherFeedback}</p>
            )}
            <Link
              href={`/student/assignments/review/${displayed.id}`}
              className="mt-3 inline-block w-fit text-sm font-bold text-accent-ink hover:underline"
            >
              Xem chi tiết bài làm →
            </Link>
          </div>
        )}

        <div className="relative z-10 grid grid-cols-2 gap-3 pt-2 md:gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-line bg-bg2 p-4 text-center transition-all hover:border-blue-100 hover:bg-blue-50/30">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600 shadow-sm">
              <ListChecks className="h-[18px] w-[18px]" />
            </div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Số câu</p>
            <p className="mt-0.5 text-lg font-black text-ink">{questions.length} câu</p>
          </div>
          {assignment.durationMinutes && (
            <div className="rounded-2xl border border-line bg-bg2 p-4 text-center transition-all hover:border-purple-100 hover:bg-purple-50/30">
              <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-purple-600 shadow-sm">
                <Timer className="h-[18px] w-[18px]" />
              </div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
                Thời lượng đề xuất
              </p>
              <p className="mt-0.5 text-lg font-black text-ink">{assignment.durationMinutes} phút</p>
            </div>
          )}
          {assignment.dueDate && (
            <div className="rounded-2xl border border-line bg-bg2 p-4 text-center transition-all hover:border-emerald-100 hover:bg-emerald-50/30">
              <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 shadow-sm">
                <Timer className="h-[18px] w-[18px]" />
              </div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Hạn nộp</p>
              <p
                className={cn(
                  'mt-0.5 text-xs font-bold',
                  overdue ? 'text-red-600' : 'text-ink',
                )}
              >
                {new Date(assignment.dueDate).toLocaleString('vi-VN')}
              </p>
            </div>
          )}
        </div>

        {matrix.length > 0 && (
          <div className="relative z-10 space-y-3 border-t border-line pt-6">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
              Cấu trúc ma trận bài làm
            </h3>
            <div className="flex flex-wrap gap-2">
              {matrix.map((m) => (
                <span
                  key={m.code}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-xs font-bold',
                    DIFFICULTY_BADGE[m.code]?.className ?? 'bg-bg2 text-muted',
                  )}
                >
                  {m.count} Câu {questions.find((q) => q.difficultyLevel.code === m.code)?.difficultyLevel.name}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="relative z-10 space-y-3 rounded-2xl border border-line bg-bg2/60 p-4 md:p-5">
          <h4 className="flex items-center gap-2 text-sm font-bold text-ink">
            <ShieldAlert className="h-[18px] w-[18px] text-amber-500" /> Lưu ý trước khi làm bài
          </h4>
          <ul className="list-disc space-y-1.5 pl-5 text-xs text-muted marker:text-accent-ink md:text-sm">
            <li>Hãy đọc kỹ đề trước khi trả lời, bài nộp rồi sẽ không thể sửa lại.</li>
            {assignment.dueDate && (
              <li>
                {assignment.allowLateSubmit
                  ? 'Nộp sau hạn vẫn được tính nhưng sẽ bị đánh dấu "nộp muộn".'
                  : 'Bài nộp sau hạn sẽ không được chấp nhận.'}
              </li>
            )}
            <li>Điểm số sẽ được đồng bộ vào bảng theo dõi tiến độ học tập cá nhân.</li>
          </ul>
        </div>

        <div className="relative z-10 flex flex-col items-center gap-3 pt-2 sm:flex-row">
          {locked ? (
            <Badge variant="destructive" className="w-fit">
              Đã hết hạn nộp bài
            </Badge>
          ) : (
            <>
              {overdue && (
                <Badge variant="warning" className="w-fit">
                  Đã quá hạn — bài nộp sẽ được đánh dấu nộp muộn
                </Badge>
              )}
              {exhausted ? (
                <Badge variant="muted" className="w-fit">
                  Bạn đã dùng hết số lượt làm cho phép
                </Badge>
              ) : (
                canStart && (
                  <Button size="lg" className="w-full sm:w-auto" onClick={() => setStarted(true)}>
                    {attemptsUsed === 0 ? 'Bắt đầu làm bài ngay' : 'Làm lại bài'}
                  </Button>
                )
              )}
            </>
          )}
        </div>
      </div>

      {attemptsUsed > 0 && (
        <p className="flex flex-wrap items-center justify-center gap-1.5 text-center text-xs text-muted">
          <History className="h-3.5 w-3.5" />
          Bạn đã làm bài tập này <span className="font-bold text-ink">{attemptsUsed} lần</span>
          {assignment.maxAttempts != null && (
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
      )}
    </div>
  );
}

/** Full assignment "take it" flow: fetches assignment + questions + this
 * student's submission history, then renders the briefing/taking screen.
 * Shared by the standalone `/student/assignments/[id]` route and the popup
 * opened from list pages (`useTakeFlow().openAssignment(id)`), so both stay
 * in sync automatically. `backHref` is only meaningful for the standalone
 * page — the popup relies on its own close button instead. */
export function AssignmentFlow({
  assignmentId,
  backHref,
}: {
  assignmentId: number;
  backHref?: string;
}) {
  const [retakeTick, setRetakeTick] = useState(0);

  const assignment = useQuery({
    queryKey: queryKeys.assignments.detail(assignmentId),
    queryFn: () => apiClient.get<AssignmentSummary>(`/assignments/${assignmentId}`),
  });

  const questions = useQuery({
    queryKey: ['assignments', assignmentId, 'questions'],
    queryFn: () => apiClient.get<SafeQuestion[]>(`/assignments/${assignmentId}/questions`),
  });

  const submissions = useQuery({
    queryKey: ['assignments', assignmentId, 'submissions', 'mine'],
    queryFn: () =>
      apiClient.get<AssignmentSubmissionSummary[]>(`/assignments/${assignmentId}/submissions/mine`),
  });

  const klass = useQuery({
    queryKey: ['classes', assignment.data?.classId],
    queryFn: () => apiClient.get<ClassSummary>(`/classes/${assignment.data!.classId}`),
    enabled: !!assignment.data,
  });

  if (assignment.isLoading || questions.isLoading || submissions.isLoading)
    return <Loader />;
  if (!assignment.data) return <p className="text-sm text-red-600">Không tìm thấy bài tập.</p>;

  if (!questions.data || questions.data.length === 0) {
    return <p className="text-sm text-muted">Bài tập chưa có câu hỏi.</p>;
  }

  return (
    <AssignmentBriefing
      key={retakeTick}
      assignment={assignment.data}
      classDisplayName={klass.data?.name ?? null}
      questions={questions.data}
      submissions={submissions.data ?? []}
      backHref={backHref}
      onSubmitted={() => setRetakeTick((t) => t + 1)}
    />
  );
}
