'use client';

import type { SafeQuestion } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  LayoutGrid,
  ShieldAlert,
  Timer,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErrorBoundary } from '@/components/shared/error-boundary';
import { MathContent } from '@/components/shared/math-content';
import {
  QuestionAnswerInput,
  QuestionMetaBadges,
  type AnswerValue,
} from '@/components/shared/question-answer-input';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';

const BOOKMARKS_QUERY_KEY = ['questions', 'bookmarks', 'mine'];

function useQuestionBookmarks() {
  const queryClient = useQueryClient();
  const bookmarks = useQuery({
    queryKey: BOOKMARKS_QUERY_KEY,
    queryFn: () => apiClient.get<{ id: number }[]>('/questions/bookmarks/mine'),
  });
  const bookmarkedIds = new Set((bookmarks.data ?? []).map((b) => b.id));

  const toggleMutation = useMutation({
    mutationFn: (questionId: number) => apiClient.post(`/questions/${questionId}/bookmark`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BOOKMARKS_QUERY_KEY }),
  });

  return { bookmarkedIds, toggle: (questionId: number) => toggleMutation.mutate(questionId) };
}

interface AntiCheatEvent {
  time: string;
  message: string;
}

/** Real, local-only tab-switch detection via the Page Visibility API — no
 * backend tracking exists, so this is never submitted, only shown live to
 * the student as an honest "who's watching" indicator during an exam. */
function useAntiCheat() {
  const [events, setEvents] = useState<AntiCheatEvent[]>([
    { time: new Date().toLocaleTimeString('vi-VN'), message: 'Đang giám sát bài thi...' },
  ]);
  useEffect(() => {
    function onVisibility() {
      if (document.hidden) {
        setEvents((prev) =>
          [
            ...prev,
            { time: new Date().toLocaleTimeString('vi-VN'), message: 'Rời khỏi tab làm bài' },
          ].slice(-30),
        );
      }
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
  const violationCount = events.filter((e) => e.message !== 'Đang giám sát bài thi...').length;
  return { events, violationCount };
}

function AntiCheatBadge({ count }: { count: number }) {
  const safe = count === 0;
  return (
    <span
      className={cn(
        'flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-medium',
        safe
          ? 'border-emerald-100 bg-emerald-50 text-emerald-600'
          : 'border-amber-200 bg-amber-50 text-amber-700',
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 animate-pulse rounded-full',
          safe ? 'bg-emerald-500' : 'bg-amber-500',
        )}
      />
      {safe ? 'An toàn' : `Cảnh báo (${count})`}
    </span>
  );
}

function AntiCheatCard({
  events,
  violationCount,
}: {
  events: AntiCheatEvent[];
  violationCount: number;
}) {
  return (
    <div className="shrink-0 rounded-xl border border-line bg-card p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-ink">
          <ShieldAlert className="h-[18px] w-[18px]" />
          <h3 className="text-sm font-semibold tracking-tight">Anti-cheat</h3>
        </div>
        <AntiCheatBadge count={violationCount} />
      </div>
      <div className="hide-scrollbar max-h-[60px] space-y-1.5 overflow-y-auto pr-1 text-[11px] text-muted">
        {events
          .slice(-6)
          .reverse()
          .map((e, i) => (
            <div key={i} className="flex gap-2">
              <span className="font-mono text-muted/70">[{e.time}]</span>
              <span>{e.message}</span>
            </div>
          ))}
      </div>
    </div>
  );
}

function PaletteButton({
  index,
  answered,
  flagged,
  onClick,
}: {
  index: number;
  answered: boolean;
  flagged: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'relative flex h-9 w-full items-center justify-center rounded border text-xs font-bold shadow-sm transition-colors md:h-8 xl:h-9',
        answered
          ? 'border-ink bg-ink text-white dark:text-bg'
          : 'border-line bg-card text-muted hover:border-ink hover:text-ink',
      )}
    >
      {index}
      {flagged && (
        <Flag className="absolute -right-1.5 -top-1.5 h-3 w-3 rounded-full bg-card fill-red-500 text-red-500 drop-shadow-sm" />
      )}
    </button>
  );
}

function SubmitConfirmModal({
  answeredCount,
  totalCount,
  unansweredNumbers,
  submitting,
  errorMessage,
  onCancel,
  onConfirm,
}: {
  answeredCount: number;
  totalCount: number;
  unansweredNumbers: number[];
  submitting?: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-extrabold text-ink">Xác nhận nộp bài</h3>
        <p className="mt-2 text-sm text-muted">
          Bạn đã làm{' '}
          <span className="font-bold text-ink">
            {answeredCount}/{totalCount}
          </span>{' '}
          câu. Sau khi nộp sẽ không thể chỉnh sửa câu trả lời.
        </p>
        {unansweredNumbers.length > 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Còn chưa làm câu: {unansweredNumbers.join(', ')}</span>
          </div>
        )}
        {errorMessage && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
            {errorMessage}
          </div>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting}>
            Tiếp tục làm bài
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className={cn(
              unansweredNumbers.length === 0
                ? 'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600'
                : 'bg-ink text-white hover:bg-ink/85 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600',
            )}
          >
            {submitting ? 'Đang nộp...' : 'Nộp bài'}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Full-screen distraction-free UI shared by practice/assignment/exam taking
 * screens — header + question cards + Prev/Next nav + "Danh sách câu hỏi"
 * sidebar palette (desktop) / bottom sheet (mobile), modeled on
 * templateUI/Student/exam-form.html. `timerLabel`/`antiCheat` are exam-only;
 * practice and assignments simply omit them.
 */
export function QuestionTakingShell({
  title,
  subtitle,
  questions,
  answers,
  onAnswerChange,
  flagged,
  onToggleFlag,
  onSubmit,
  submitting,
  submitError,
  submitLabel = 'Nộp bài',
  timerLabel,
  timerDanger,
  timerWarning,
  draftSavedAt,
  antiCheat = false,
}: {
  title: string;
  subtitle?: string;
  questions: SafeQuestion[];
  answers: Record<number, AnswerValue>;
  onAnswerChange: (questionId: number, value: AnswerValue) => void;
  flagged: Set<number>;
  onToggleFlag: (questionId: number) => void;
  onSubmit: () => void;
  submitting?: boolean;
  submitError?: string | null;
  submitLabel?: string;
  timerLabel?: string | null;
  timerDanger?: boolean;
  /** Amber tier before `timerDanger` (red + pulse). */
  timerWarning?: boolean;
  /** Timestamp of the last local draft save; shows a "saved" hint when set. */
  draftSavedAt?: number | null;
  antiCheat?: boolean;
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { events, violationCount } = useAntiCheat();
  const { bookmarkedIds, toggle: toggleBookmark } = useQuestionBookmarks();

  function goTo(index: number) {
    const q = questions[index];
    if (!q) return;
    setCurrentIndex(index);
    document.getElementById(`q-${q.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;
  const mcQuestions = questions.filter((q) => q.questionType.code !== 'essay');
  const essayQuestions = questions.filter((q) => q.questionType.code === 'essay');
  const unansweredNumbers = questions
    .map((q, i) => (answers[q.id] === undefined ? i + 1 : null))
    .filter((n): n is number => n !== null);
  const allAnswered = questions.length > 0 && answeredCount === questions.length;
  // "Nộp bài" lights up in emerald once every question is answered, so
  // there's a clear visual cue the student is actually done — otherwise it
  // sits in a neutral tone. bg-ink was used here before, but --ink flips to
  // a near-white color in dark mode, which turned this large button into a
  // glaring bright block against the dark UI; both states now use their own
  // fixed colors instead so dark mode stays readable without the glare.
  const submitButtonCls = cn(
    'items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium shadow-sm transition-colors disabled:opacity-60',
    allAnswered
      ? 'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600'
      : 'bg-ink text-white hover:bg-ink/85 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600',
  );

  return (
    <div className="theme-app fixed inset-0 z-50 flex flex-col overflow-hidden bg-bg2">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-card px-3 shadow-sm md:h-16 md:px-6">
        <div className="flex min-w-0 items-center gap-3 truncate md:gap-6">
          <div className="flex shrink-0 items-center gap-1.5 text-base font-black tracking-tighter text-ink md:gap-2 md:text-lg">
            {/* eslint-disable-next-line @next/next/no-img-element -- small static brand mark, not worth next/image's overhead here */}
            <img src="/logo.png" alt="" className="h-5 w-5 shrink-0 rounded object-cover" />
            <span className="hidden sm:inline">SPEEDUP</span>
          </div>
          <div className="hidden h-4 w-px bg-line md:block" />
          <div className="flex min-w-0 flex-col text-xs md:flex-row md:items-center md:gap-2 md:text-sm">
            <span className="truncate font-bold tracking-tight text-ink md:font-medium">
              {title}
            </span>
            <span className="text-[10px] text-muted md:hidden">
              {subtitle ?? `${questions.length} câu`}
            </span>
            {subtitle && <span className="hidden text-muted md:inline">{subtitle}</span>}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3 md:gap-6">
          {draftSavedAt != null && (
            <span
              key={draftSavedAt}
              role="status"
              className="hidden items-center gap-1 text-xs font-medium text-muted sm:flex"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Đã lưu tự động
            </span>
          )}
          {timerLabel !== undefined && (
            <div
              className={cn(
                'flex items-center gap-1.5 rounded-md border px-2 py-1.5 font-mono text-xs font-bold transition-colors md:gap-2 md:px-3 md:text-sm',
                timerDanger
                  ? 'animate-pulse border-red-200 bg-red-50 text-red-600'
                  : timerWarning
                    ? 'border-amber-300 bg-amber-50 text-amber-700'
                    : 'border-line bg-bg2 text-ink',
              )}
            >
              <Timer className="h-4 w-4" /> {timerLabel ?? '--:--'}
            </div>
          )}
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={submitting}
            className={cn('hidden md:flex', submitButtonCls)}
          >
            <CheckCircle2 className="h-4 w-4" /> {submitting ? 'Đang nộp...' : submitLabel}
          </button>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-hidden">
        <div className="mx-auto flex h-full max-w-7xl flex-col gap-6 md:flex-row md:p-6">
          <div className="hide-scrollbar flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 pb-24 md:p-0 md:pb-0">
            {questions.map((q, i) => (
              <div
                key={q.id}
                id={`q-${q.id}`}
                className="scroll-mt-4 shrink-0 overflow-hidden rounded-xl border border-line bg-card shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-bg2/60 px-4 py-2.5 md:px-6 md:py-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm md:gap-3">
                    <span className="text-sm font-bold md:text-base">Câu {i + 1}</span>
                    <QuestionMetaBadges question={q} variant="exam" />
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleBookmark(q.id)}
                      title={bookmarkedIds.has(q.id) ? 'Bỏ lưu câu hỏi' : 'Lưu câu hỏi'}
                      className={cn(
                        '-my-2 flex items-center gap-1 py-2 text-[11px] font-medium transition-colors md:text-xs',
                        bookmarkedIds.has(q.id) ? 'text-amber-500' : 'text-muted hover:text-ink',
                      )}
                    >
                      <Bookmark
                        className={cn(
                          'h-4 w-4 md:h-[18px] md:w-[18px]',
                          bookmarkedIds.has(q.id) && 'fill-amber-500',
                        )}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFlag(q.id)}
                      className={cn(
                        '-my-2 flex items-center gap-1 py-2 text-[11px] font-medium transition-colors md:text-xs',
                        flagged.has(q.id) ? 'text-ink' : 'text-muted hover:text-ink',
                      )}
                    >
                      <Flag
                        className={cn(
                          'h-4 w-4 md:h-[18px] md:w-[18px]',
                          flagged.has(q.id) && 'fill-red-500 text-red-500',
                        )}
                      />
                      <span className="hidden sm:inline">Xem lại</span>
                    </button>
                  </div>
                </div>
                <div className="p-4 md:p-6">
                  <ErrorBoundary
                    fallback={() => (
                      <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
                        Câu {i + 1} bị lỗi hiển thị. Các câu khác vẫn làm bình thường — vui lòng
                        báo giáo viên/quản trị viên về câu hỏi #{q.id}.
                      </p>
                    )}
                  >
                    <div className="mb-4 select-none text-sm leading-relaxed text-ink md:mb-6 md:text-base">
                      <MathContent text={q.content} />
                    </div>
                    <QuestionAnswerInput
                      question={q}
                      value={answers[q.id]}
                      onChange={(value) => onAnswerChange(q.id, value)}
                      variant="exam"
                    />
                  </ErrorBoundary>
                </div>
              </div>
            ))}

            <div className="flex shrink-0 items-center justify-between pb-6 pt-2 md:pb-0">
              <button
                type="button"
                onClick={() => goTo(currentIndex - 1)}
                disabled={currentIndex === 0}
                className="flex items-center gap-1.5 rounded-md border border-line bg-card px-3 py-2 text-xs font-medium text-muted shadow-sm transition-colors hover:bg-bg2 disabled:opacity-40 md:gap-2 md:px-4 md:text-sm"
              >
                <ChevronLeft className="h-4 w-4" /> Câu trước
              </button>
              <button
                type="button"
                onClick={() => goTo(currentIndex + 1)}
                disabled={currentIndex === questions.length - 1}
                className="flex items-center gap-1.5 rounded-md border border-line bg-card px-3 py-2 text-xs font-medium text-ink shadow-sm transition-colors hover:bg-bg2 disabled:opacity-40 md:gap-2 md:px-4 md:text-sm"
              >
                Câu tiếp <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <aside className="hidden w-[320px] shrink-0 flex-col gap-6 pb-6 lg:flex xl:w-[360px]">
            <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-line bg-card shadow-sm">
              <div className="shrink-0 border-b border-line bg-bg2/60 p-5">
                <h3 className="mb-4 flex items-center justify-between text-sm font-semibold tracking-tight text-ink">
                  Danh sách câu hỏi
                  <span className="rounded-full border border-line bg-card px-2 py-0.5 text-xs font-normal text-muted">
                    Tổng: {questions.length}
                  </span>
                </h3>
                <div className="mb-4 grid grid-cols-3 gap-2 text-center text-xs font-medium">
                  <div className="flex flex-col items-center rounded border border-line bg-card p-2 shadow-sm">
                    <span className="mb-0.5 text-lg text-ink">{answeredCount}</span>
                    <span className="text-muted">Đã làm</span>
                  </div>
                  <div className="flex flex-col items-center rounded border border-line bg-card p-2 shadow-sm">
                    <span className="mb-0.5 text-lg text-ink">
                      {questions.length - answeredCount}
                    </span>
                    <span className="text-muted">Chưa làm</span>
                  </div>
                  <div className="flex flex-col items-center rounded border border-line bg-card p-2 shadow-sm">
                    <span className="mb-0.5 text-lg text-ink">{flagged.size}</span>
                    <span className="flex items-center gap-1 text-muted">
                      <Flag className="h-3 w-3 fill-red-500 text-red-500" /> Xem lại
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-line/50">
                  <div
                    className="h-1.5 rounded-full bg-ink transition-all duration-300"
                    style={{ width: `${(answeredCount / questions.length) * 100}%` }}
                  />
                </div>
              </div>
              <div className="hide-scrollbar flex-1 overflow-y-auto p-5">
                <div className="mb-3 text-[11px] font-bold uppercase tracking-wider text-muted">
                  Phần 1: Trắc nghiệm
                </div>
                <div className="mb-6 grid grid-cols-5 gap-2">
                  {mcQuestions.map((q) => {
                    const i = questions.indexOf(q);
                    return (
                      <PaletteButton
                        key={q.id}
                        index={i + 1}
                        answered={answers[q.id] !== undefined}
                        flagged={flagged.has(q.id)}
                        onClick={() => goTo(i)}
                      />
                    );
                  })}
                </div>
                {essayQuestions.length > 0 && (
                  <>
                    <div className="mb-3 text-[11px] font-bold uppercase tracking-wider text-muted">
                      Phần 2: Tự luận
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {essayQuestions.map((q) => {
                        const i = questions.indexOf(q);
                        return (
                          <PaletteButton
                            key={q.id}
                            index={i + 1}
                            answered={answers[q.id] !== undefined}
                            flagged={flagged.has(q.id)}
                            onClick={() => goTo(i)}
                          />
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
            {antiCheat && <AntiCheatCard events={events} violationCount={violationCount} />}
          </aside>
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-line bg-card/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_10px_rgba(0,0,0,0.05)] backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-card text-sm font-bold text-ink shadow-sm"
        >
          <LayoutGrid className="h-5 w-5" /> Bảng câu hỏi ({answeredCount}/{questions.length})
        </button>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          disabled={submitting}
          className={cn(
            'flex h-12 w-1/3 max-w-[140px] items-center justify-center rounded-xl text-sm font-bold shadow-md',
            submitButtonCls,
          )}
        >
          <CheckCircle2 className="h-4 w-4" /> {submitLabel}
        </button>
      </div>

      {mobileSheetOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="flex h-[80vh] max-h-[80dvh] w-full flex-col rounded-t-3xl bg-card pb-[env(safe-area-inset-bottom)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              className="flex w-full justify-center py-3"
            >
              <span className="h-1.5 w-12 rounded-full bg-line" />
            </button>
            <div className="flex shrink-0 items-center justify-between border-b border-line px-5 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-ink">Ma trận đề</h3>
                <div className="mt-1 flex items-center gap-4 text-xs font-medium text-muted">
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm border border-line bg-bg2" /> Chưa làm
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-ink" /> Đã làm
                  </span>
                </div>
              </div>
            </div>
            <div className="hide-scrollbar flex-1 overflow-y-auto bg-bg2/50 p-5">
              <div className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">
                Phần 1: Trắc nghiệm
              </div>
              <div className="mb-6 grid grid-cols-6 gap-2 sm:grid-cols-8">
                {mcQuestions.map((q) => {
                  const i = questions.indexOf(q);
                  return (
                    <PaletteButton
                      key={q.id}
                      index={i + 1}
                      answered={answers[q.id] !== undefined}
                      flagged={flagged.has(q.id)}
                      onClick={() => {
                        goTo(i);
                        setMobileSheetOpen(false);
                      }}
                    />
                  );
                })}
              </div>
              {essayQuestions.length > 0 && (
                <>
                  <div className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">
                    Phần 2: Tự luận
                  </div>
                  <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
                    {essayQuestions.map((q) => {
                      const i = questions.indexOf(q);
                      return (
                        <PaletteButton
                          key={q.id}
                          index={i + 1}
                          answered={answers[q.id] !== undefined}
                          flagged={flagged.has(q.id)}
                          onClick={() => {
                            goTo(i);
                            setMobileSheetOpen(false);
                          }}
                        />
                      );
                    })}
                  </div>
                </>
              )}
            </div>
            {antiCheat && (
              <div className="shrink-0 border-t border-line bg-card p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink">Anti-cheat:</span>
                  <AntiCheatBadge count={violationCount} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {confirmOpen && (
        <SubmitConfirmModal
          answeredCount={answeredCount}
          totalCount={questions.length}
          unansweredNumbers={unansweredNumbers}
          submitting={submitting}
          errorMessage={submitError}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={onSubmit}
        />
      )}
    </div>
  );
}
