'use client';

import type {
  LessonSummary,
  PracticeAttemptResult,
  PracticeSetSummary,
  SafeQuestion,
} from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock3, ListChecks, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { PremiumLockCard } from '@/components/shared/lesson-content-panel';
import { MathContent } from '@/components/shared/math-content';
import { type AnswerValue } from '@/components/shared/question-answer-input';
import { QuestionTakingShell } from '@/components/shared/question-taking-shell';
import { Button } from '@/components/ui/button';
import { ApiError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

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

function PracticeBriefing({ setId, questions }: { setId: number; questions: SafeQuestion[] }) {
  const [started, setStarted] = useState(false);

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
    return <TakingPractice setId={setId} questions={questions} />;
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
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-3 pt-6 md:gap-4">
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
          <Button size="lg" onClick={() => setStarted(true)} className="w-full sm:w-auto">
            Bắt đầu làm bài ngay
          </Button>
        </div>
      </div>
    </div>
  );
}

function TakingPractice({ setId, questions }: { setId: number; questions: SafeQuestion[] }) {
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState<Record<number, AnswerValue>>({});
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [result, setResult] = useState<PracticeAttemptResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const submitMutation = useMutation({
    mutationFn: () =>
      apiClient.post<PracticeAttemptResult>(`/practice-sets/${setId}/attempts`, { answers }),
    onSuccess: (data) => {
      setResult(data);
      queryClient.invalidateQueries({ queryKey: queryKeys.gamification() });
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

  if (result) {
    return (
      <div className="flex max-w-2xl flex-col gap-6">
        <div className="rounded-3xl border border-line bg-card p-8 text-center shadow-sm">
          <div className="text-5xl font-black text-accent-ink">{result.attempt.score}/10</div>
          <p className="mt-1 text-sm text-muted">
            Đúng {result.attempt.correctCount}/{result.attempt.totalQuestions} câu
          </p>
        </div>
        <div className="flex flex-col gap-4">
          {result.results.map((r, i) => (
            <div
              key={r.questionId}
              className="rounded-2xl border border-line bg-card p-5 shadow-sm"
            >
              <div className="mb-2 flex items-center gap-2 font-medium text-ink">
                {r.isCorrect ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-red-600" />
                )}
                Câu {i + 1}: <MathContent text={questions[i].content} />
              </div>
              <p className="text-sm text-muted">
                Lời giải: <MathContent text={r.solution} />
              </p>
            </div>
          ))}
        </div>
        <Button
          variant="ghost"
          onClick={() => {
            setResult(null);
            setAnswers({});
          }}
          className="self-start"
        >
          <RotateCcw className="h-4 w-4" /> Làm lại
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
    />
  );
}

export default function PracticeTakingPage() {
  const params = useParams<{ setId: string }>();
  const setId = Number(params.setId);

  const questions = useQuery({
    queryKey: queryKeys.practiceSets.questions(setId),
    queryFn: () => apiClient.get<SafeQuestion[]>(`/practice-sets/${setId}/questions`),
  });

  if (questions.isLoading) return <p className="text-sm text-muted">Đang tải...</p>;
  if (questions.error instanceof ApiError && questions.error.status === 403) {
    return <PremiumLockCard />;
  }
  if (!questions.data || questions.data.length === 0) {
    return <p className="text-sm text-muted">Bài luyện tập chưa có câu hỏi.</p>;
  }

  return <PracticeBriefing setId={setId} questions={questions.data} />;
}
