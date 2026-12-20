'use client';

import type {
  LessonSummary,
  PracticeAttemptResult,
  PracticeSetSummary,
  SafeQuestion,
} from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Clock3, ListChecks, RotateCcw, Trophy } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { PremiumLockCard } from '@/components/shared/lesson-content-panel';
import { PracticeAttemptReviewPanel } from '@/components/shared/practice-attempt-review';
import { type AnswerValue } from '@/components/shared/question-answer-input';
import { QuestionTakingShell } from '@/components/shared/question-taking-shell';
import { Button } from '@/components/ui/button';
import { ApiError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { Loader } from '@/components/ui/loader';

const DIFFICULTY_ORDER = ['nhan_biet', 'thong_hieu', 'van_dung', 'van_dung_cao'];
const DIFFICULTY_CHIP: Record<string, string> = {
  nhan_biet: 'bg-green-50 text-green-700 border-green-100',
  thong_hieu: 'bg-yellow-50 text-yellow-700 border-yellow-100',
  van_dung: 'bg-orange-50 text-orange-700 border-orange-100',
  van_dung_cao: 'bg-red-50 text-red-700 border-red-100',
};

interface PracticeAttemptRow {
  id: number;
  score: number | string;
  correctCount: number;
  totalQuestions: number;
  submittedAt: string;
}

function PracticeBriefing({
  setId,
  questions,
  refetchQuestions,
}: {
  setId: number;
  questions: SafeQuestion[];
  /** Re-samples the question set from the server right before a fresh
   * attempt starts — a random (isRandom) set must NOT reuse whatever sample
   * happened to be cached from the last time this page loaded, or a student
   * retrying (or leaving and quickly coming back) keeps seeing the exact
   * same questions until a hard reload clears the cache. */
  refetchQuestions: () => Promise<{ data?: SafeQuestion[] }>;
}) {
  const [started, setStarted] = useState(false);
  const [startingUp, setStartingUp] = useState(false);

  const practiceSet = useQuery({
    queryKey: queryKeys.practiceSets.detail(setId),
    queryFn: () => apiClient.get<PracticeSetSummary>(`/practice-sets/${setId}`),
  });

  const lesson = useQuery({
    queryKey: queryKeys.lessons.detail(practiceSet.data?.lessonId ?? 0),
    queryFn: () => apiClient.get<LessonSummary>(`/lessons/${practiceSet.data!.lessonId}`),
    enabled: !!practiceSet.data,
  });

  const attempts = useQuery({
    queryKey: ['practice-sets', setId, 'attempts', 'mine'],
    queryFn: () => apiClient.get<PracticeAttemptRow[]>(`/practice-sets/${setId}/attempts/mine`),
  });

  if (started) {
    return (
      <TakingPractice
        setId={setId}
        lessonId={practiceSet.data?.lessonId ?? null}
        questions={questions}
        durationMinutes={practiceSet.data?.durationMinutes ?? null}
        refetchQuestions={refetchQuestions}
      />
    );
  }

  const difficultyCounts = questions.reduce<Record<string, number>>((acc, q) => {
    acc[q.difficultyLevel.code] = (acc[q.difficultyLevel.code] ?? 0) + 1;
    return acc;
  }, {});
  const bestScore =
    attempts.data && attempts.data.length > 0
      ? Math.max(...attempts.data.map((a) => Number(a.score)))
      : null;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="relative overflow-hidden rounded-3xl border border-line bg-card p-6 shadow-sm md:p-8">
        <div className="absolute right-0 top-0 -z-0 h-32 w-32 rounded-bl-full bg-accent/5" />
        <div className="relative z-10 max-w-[85%] space-y-2">
          {lesson.data && (
            <span className="inline-block rounded-md bg-accent/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">
              {lesson.data.title}
            </span>
          )}
          <h1 className="text-xl font-black leading-tight tracking-tight text-ink md:text-2xl">
            {practiceSet.data?.title ?? 'Bài luyện tập'}
          </h1>
          {practiceSet.data?.durationMinutes ? (
            <p className="flex items-center gap-1 text-xs font-medium text-muted">
              <Clock3 className="h-3.5 w-3.5" /> Thời gian làm bài: {practiceSet.data.durationMinutes} phút
            </p>
          ) : null}
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-3 pt-6 lg:grid-cols-3 md:gap-4">
          <div className="rounded-2xl border border-line bg-bg2 p-4 text-center">
            <span className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600 shadow-sm">
              <ListChecks className="h-4 w-4 md:h-5 md:w-5" />
            </span>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">Số câu hỏi</p>
            <p className="mt-0.5 text-lg font-black text-ink md:text-xl">{questions.length} câu</p>
          </div>
          <div className="rounded-2xl border border-line bg-bg2 p-4 text-center">
            <span className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-purple-600 shadow-sm">
              <Clock3 className="h-4 w-4 md:h-5 md:w-5" />
            </span>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">Số lần làm</p>
            <p className="mt-0.5 text-lg font-black text-ink md:text-xl">
              {attempts.data?.length ?? 0} lần
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-bg2 p-4 text-center">
            <span className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 shadow-sm">
              <Trophy className="h-4 w-4 md:h-5 md:w-5" />
            </span>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">Điểm cao nhất</p>
            <p className="mt-0.5 text-lg font-black text-emerald-600 md:text-xl">
              {bestScore !== null ? bestScore.toFixed(1) : '—'}
              <span className="text-xs font-normal text-muted">/10</span>
            </p>
          </div>
        </div>

        <div className="relative z-10 space-y-3 border-t border-line pt-6">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
            Cấu trúc ma trận bài làm
          </h3>
          <div className="flex flex-wrap gap-2">
            {DIFFICULTY_ORDER.filter((code) => difficultyCounts[code]).map((code) => (
              <span
                key={code}
                className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${DIFFICULTY_CHIP[code]}`}
              >
                {difficultyCounts[code]} câu{' '}
                {questions.find((q) => q.difficultyLevel.code === code)?.difficultyLevel.name}
              </span>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center gap-3 pt-2 sm:flex-row">
          <Button
            size="lg"
            disabled={startingUp}
            onClick={async () => {
              setStartingUp(true);
              await refetchQuestions();
              setStartingUp(false);
              setStarted(true);
            }}
            className="w-full sm:w-auto"
          >
            {startingUp ? 'Đang chuẩn bị đề...' : 'Bắt đầu làm bài ngay'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function TakingPractice({
  setId,
  lessonId,
  questions: initialQuestions,
  durationMinutes,
  refetchQuestions,
}: {
  setId: number;
  lessonId: number | null;
  questions: SafeQuestion[];
  durationMinutes?: number | null;
  refetchQuestions: () => Promise<{ data?: SafeQuestion[] }>;
}) {
  const queryClient = useQueryClient();
  // Frozen for the attempt: a background refetch of a random set returns a
  // different sample and must not swap questions under the student.
  const [questions, setQuestions] = useState(initialQuestions);
  const [answers, setAnswers] = useState<Record<number, AnswerValue>>({});
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [result, setResult] = useState<PracticeAttemptResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [restarting, setRestarting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(
    durationMinutes ? durationMinutes * 60 : null,
  );
  const autoSubmitted = useRef(false);

  const submitMutation = useMutation({
    mutationFn: () =>
      apiClient.post<PracticeAttemptResult>(`/practice-sets/${setId}/attempts`, {
        answers,
        questionIds: questions.map((q) => q.id),
      }),
    onSuccess: (data) => {
      setResult(data);
      queryClient.invalidateQueries({ queryKey: queryKeys.gamification() });
      // Submitting is what auto-completes this lesson's practice-set part
      // server-side (see markCompletedFromPractice) — and, if it was the
      // last required part, the whole lesson. Every "tiến độ" surface
      // derived from that needs a nudge or it just sits stale until reload.
      if (lessonId !== null) {
        queryClient.invalidateQueries({ queryKey: ['lessons', lessonId, 'parts', 'progress'] });
        queryClient.invalidateQueries({ queryKey: ['lessons', lessonId, 'progress'] });
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.statistics.me() });
      queryClient.invalidateQueries({ queryKey: ['lessons', 'grade-progress', 'mine'] });
      queryClient.invalidateQueries({ queryKey: ['lessons', 'continue'] });
    },
    onError: (err) => setSubmitError(err instanceof ApiError ? err.message : 'Không nộp được bài'),
  });

  useEffect(() => {
    if (secondsLeft === null || result) return;
    if (secondsLeft <= 0) {
      if (!autoSubmitted.current) {
        autoSubmitted.current = true;
        submitMutation.mutate();
      }
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => (s !== null ? s - 1 : null)), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, result]);

  const timerLabel =
    secondsLeft === null
      ? undefined
      : `${String(Math.floor(Math.max(secondsLeft, 0) / 60)).padStart(2, '0')}:${String(
          Math.max(secondsLeft, 0) % 60,
        ).padStart(2, '0')}`;

  function toggleFlag(questionId: number) {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  }

  if (result) {
    return (
      <div className="flex flex-col items-center gap-4">
        <PracticeAttemptReviewPanel attemptId={result.attempt.id} />
        <Button
          variant="ghost"
          disabled={restarting}
          onClick={async () => {
            setRestarting(true);
            // Re-sample from the server before going back in — otherwise a
            // random (isRandom) set would just replay the exact same cached
            // question list from the first attempt.
            const next = await refetchQuestions();
            if (next.data) setQuestions(next.data);
            setRestarting(false);
            setSubmitError(null);
            setResult(null);
            setAnswers({});
            setFlagged(new Set());
            setSecondsLeft(durationMinutes ? durationMinutes * 60 : null);
            autoSubmitted.current = false;
          }}
        >
          <RotateCcw className="h-4 w-4" /> {restarting ? 'Đang chuẩn bị đề...' : 'Làm lại'}
        </Button>
      </div>
    );
  }

  return (
    <QuestionTakingShell
      title="Bài luyện tập"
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
      timerLabel={timerLabel}
      timerDanger={secondsLeft !== null && secondsLeft < 60}
      timerWarning={secondsLeft !== null && secondsLeft < 300}
    />
  );
}

export default function PracticeTakingPage() {
  const params = useParams<{ setId: string }>();
  const setId = Number(params.setId);
  const router = useRouter();

  const questions = useQuery({
    queryKey: queryKeys.practiceSets.questions(setId),
    queryFn: () => apiClient.get<SafeQuestion[]>(`/practice-sets/${setId}/questions`),
  });

  return (
    <div className="flex flex-col gap-4">
      <button
        onClick={() => router.back()}
        className="flex w-fit items-center gap-1.5 text-sm font-bold text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Quay lại
      </button>

      {questions.isLoading && <Loader />}
      {questions.error instanceof ApiError && questions.error.status === 403 && <PremiumLockCard />}
      {questions.data && questions.data.length === 0 && (
        <p className="text-sm text-muted">Bài luyện tập chưa có câu hỏi.</p>
      )}
      {questions.data && questions.data.length > 0 && (
        <PracticeBriefing setId={setId} questions={questions.data} refetchQuestions={questions.refetch} />
      )}
    </div>
  );
}
