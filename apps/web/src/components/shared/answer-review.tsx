import type { GridInOptions, QuestionOption } from '@mathverse/shared-types';
import { CheckCircle2, XCircle } from 'lucide-react';
import { MathContent } from '@/components/shared/math-content';
import { TYPE_BADGE } from '@/components/shared/question-answer-input';
import { cn } from '@/lib/utils';

/** Shape both exam and practice per-question review items satisfy — essay
 * fields are optional since practice never has essay questions (rejected at
 * attach-time), only exams do. */
export interface ReviewAnswerItem {
  questionId: number;
  content: string;
  options: { options: QuestionOption[] } | GridInOptions | null;
  questionType: { code: string; name: string };
  studentAnswer: unknown;
  correctAnswer: Record<string, unknown> | null;
  /** Null while the teacher hasn't published solutions for this attempt yet. */
  solution: string | null;
  isCorrect: boolean | null;
  isEssay?: boolean;
  manualScore?: number | null;
  pointsPerQuestion?: number;
}

function OptionRow({
  label,
  text,
  state,
}: {
  label: string;
  text: string;
  /** 'selected' = the student's pick, while the answer key is withheld. */
  state: 'correct' | 'wrong' | 'neutral' | 'selected';
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-xl border-2 p-3 text-sm',
        state === 'correct' && 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-900',
        state === 'wrong' && 'border-red-500 bg-red-50 font-semibold text-red-900',
        state === 'neutral' && 'border-line text-ink',
        state === 'selected' && 'border-ink font-semibold text-ink',
      )}
    >
      <span
        className={cn(
          'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
          state === 'correct' && 'bg-emerald-500 text-white',
          state === 'wrong' && 'bg-red-500 text-white',
          state === 'neutral' && 'bg-bg2 text-muted',
          state === 'selected' && 'bg-ink text-white dark:text-bg',
        )}
      >
        {state === 'correct' ? (
          <CheckCircle2 className="h-3.5 w-3.5" />
        ) : state === 'wrong' ? (
          <XCircle className="h-3.5 w-3.5" />
        ) : (
          label
        )}
      </span>
      <MathContent text={text} />
    </div>
  );
}

function AnswerBreakdown({ item }: { item: ReviewAnswerItem }) {
  const optionsData = item.options;
  const options = optionsData && 'options' in optionsData ? optionsData.options : [];
  const code = item.questionType.code;
  const keyHidden = item.correctAnswer === null;
  const optionState = (isCorrectOpt: boolean, isSelected: boolean) => {
    if (keyHidden) return !isSelected ? 'neutral' : item.isCorrect ? 'correct' : 'selected';
    return isCorrectOpt ? 'correct' : isSelected ? 'wrong' : 'neutral';
  };

  if (code === 'single_choice') {
    const correct = (item.correctAnswer as { correctOption?: string } | null)?.correctOption;
    const selected = (item.studentAnswer as { selectedOption?: string } | undefined)
      ?.selectedOption;
    return (
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {options.map((opt, idx) => {
          const isCorrectOpt = opt.id === correct;
          const isSelected = opt.id === selected;
          const state = optionState(isCorrectOpt, isSelected);
          return (
            <OptionRow
              key={opt.id}
              label={String.fromCharCode(65 + idx)}
              text={`${String.fromCharCode(65 + idx)}. ${opt.text}`}
              state={state}
            />
          );
        })}
        {selected === undefined && (
          <p className="col-span-full text-xs font-bold text-orange-600">
            Bạn đã bỏ trống câu này.
          </p>
        )}
      </div>
    );
  }

  if (code === 'multiple_choice') {
    const correctSet = new Set(
      ((item.correctAnswer as { correctOptions?: string[] } | null)?.correctOptions ??
        []) as string[],
    );
    const selectedSet = new Set(
      ((item.studentAnswer as { selectedOptions?: string[] } | undefined)?.selectedOptions ??
        []) as string[],
    );
    return (
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {options.map((opt, idx) => {
          const isCorrectOpt = correctSet.has(opt.id);
          const isSelected = selectedSet.has(opt.id);
          const state = optionState(isCorrectOpt, isSelected);
          return (
            <OptionRow
              key={opt.id}
              label={String.fromCharCode(65 + idx)}
              text={`${String.fromCharCode(65 + idx)}. ${opt.text}`}
              state={state}
            />
          );
        })}
      </div>
    );
  }

  if (code === 'true_false') {
    const correct = (item.correctAnswer as Record<string, boolean> | null) ?? {};
    const given = (item.studentAnswer as Record<string, boolean> | undefined) ?? {};
    return (
      <div className="flex flex-col gap-2">
        {options.map((opt) => {
          const studentValue = given[opt.id];
          const correctValue = correct[opt.id];
          const matches = keyHidden ? !!item.isCorrect : studentValue === correctValue;
          return (
            <div
              key={opt.id}
              className={cn(
                'flex flex-col gap-2 rounded-xl border-2 p-3 text-sm sm:flex-row sm:items-center sm:justify-between',
                matches
                  ? 'border-emerald-200 bg-emerald-50/50'
                  : keyHidden
                    ? 'border-line'
                    : 'border-red-200 bg-red-50/50',
              )}
            >
              <MathContent text={opt.text} className="text-ink" />
              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={cn(
                    'rounded-lg px-3 py-1 text-xs font-bold',
                    studentValue === true
                      ? matches
                        ? 'bg-emerald-500 text-white'
                        : 'bg-red-500 text-white'
                      : 'bg-bg2 text-muted',
                  )}
                >
                  Bạn chọn: {studentValue === undefined ? '—' : studentValue ? 'Đúng' : 'Sai'}
                </span>
                {!matches && !keyHidden && (
                  <span className="rounded-lg bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                    Đáp án: {correctValue ? 'Đúng' : 'Sai'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (code === 'grid_in' || code === 'short_answer') {
    const given = (item.studentAnswer as { answer?: string } | undefined)?.answer;
    const correct = (item.correctAnswer as { answer?: string } | null)?.answer;
    return (
      <div className="flex flex-wrap gap-2.5">
        <span
          className={cn(
            'rounded-xl border-2 px-4 py-2 text-sm font-bold',
            item.isCorrect
              ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
              : 'border-red-500 bg-red-50 text-red-900',
          )}
        >
          Bạn trả lời: {given ? given : <span className="italic opacity-70">(bỏ trống)</span>}
        </span>
        {!item.isCorrect && !keyHidden && (
          <span className="rounded-xl border-2 border-emerald-500 bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-900">
            Đáp án đúng: {correct}
          </span>
        )}
      </div>
    );
  }

  // essay
  const text = (item.studentAnswer as { text?: string } | undefined)?.text;
  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-xl border border-line bg-bg2 p-4 text-sm text-ink">
        {text ? (
          <MathContent text={text} />
        ) : (
          <span className="italic text-muted">Chưa làm bài</span>
        )}
      </div>
      {item.manualScore != null ? (
        <span className="w-fit rounded-lg bg-accent/10 px-3 py-1 text-xs font-bold text-accent-ink">
          Điểm chấm: {item.manualScore}/{item.pointsPerQuestion}
        </span>
      ) : (
        <span className="w-fit rounded-lg bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-600">
          Đang chờ giáo viên chấm
        </span>
      )}
    </div>
  );
}

/** One question's full review — number, type badge, correctness badge,
 * content, the color-coded answer breakdown, and the solution. Shared by
 * exam and practice review panels so both stay pixel-identical. */
export function QuestionReviewCard({ item, index }: { item: ReviewAnswerItem; index: number }) {
  const typeBadge = TYPE_BADGE[item.questionType.code as keyof typeof TYPE_BADGE];
  return (
    <div className="rounded-2xl border border-line bg-card p-5 shadow-sm md:p-6">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-sm font-black text-ink">Câu {index + 1}</span>
        {typeBadge && (
          <span className={cn('rounded px-2 py-0.5 text-[11px] font-bold', typeBadge.className)}>
            {typeBadge.label}
          </span>
        )}
        {!item.isEssay && item.isCorrect !== null && (
          <span
            className={cn(
              'ml-auto flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold',
              item.isCorrect ? 'bg-emerald-500/10 text-emerald-600' : 'bg-red-500/10 text-red-600',
            )}
          >
            {item.isCorrect ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <XCircle className="h-3.5 w-3.5" />
            )}
            {item.isCorrect ? 'Đúng' : 'Sai'}
          </span>
        )}
      </div>
      <div className="mb-4 font-medium text-ink">
        <MathContent text={item.content} />
      </div>
      <AnswerBreakdown item={item} />
      <div className="mt-4 rounded-xl bg-bg2 p-4 text-sm text-muted">
        <span className="font-bold text-ink">Lời giải: </span>
        {item.solution ? (
          <MathContent text={item.solution} />
        ) : (
          <span className="italic">Giáo viên chưa công khai lời giải cho câu này.</span>
        )}
      </div>
    </div>
  );
}
