import type { QuestionOption } from '@mathverse/shared-types';
import { MathContent } from '@/components/shared/math-content';
import { cn } from '@/lib/utils';

/** Read-only "correct answer" preview for a question — teacher-facing (no
 * student answer involved), used in the question bank list and anywhere a
 * teacher is picking/reviewing a question to attach to an assignment/exam. */
export function AnswerPreview({
  typeCode,
  options,
  correctAnswer,
}: {
  typeCode: string;
  options: QuestionOption[];
  correctAnswer: Record<string, unknown> | null;
}) {
  if (typeCode === 'single_choice' || typeCode === 'multiple_choice') {
    const correctSet =
      typeCode === 'single_choice'
        ? new Set([correctAnswer?.correctOption as string | undefined].filter(Boolean) as string[])
        : new Set(((correctAnswer?.correctOptions as string[] | undefined) ?? []) as string[]);
    return (
      <div className="grid grid-cols-2 gap-2 text-sm text-slate-600 dark:text-slate-300 md:grid-cols-4">
        {options.map((opt, idx) => {
          const isCorrect = correctSet.has(opt.id);
          return (
            <div
              key={opt.id}
              className={cn(
                'relative rounded border p-2',
                isCorrect
                  ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-400'
                  : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800',
              )}
            >
              {isCorrect && (
                <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] text-white">
                  ✓
                </span>
              )}
              {String.fromCharCode(65 + idx)}. <MathContent text={opt.text} />
            </div>
          );
        })}
      </div>
    );
  }

  if (typeCode === 'true_false') {
    const correct = (correctAnswer as Record<string, boolean> | null) ?? {};
    return (
      <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
        {options.map((opt, idx) => {
          const value = correct[opt.id];
          return (
            <div
              key={opt.id}
              className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800"
            >
              <span>
                {String.fromCharCode(97 + idx)}) <MathContent text={opt.text} />
              </span>
              <span
                className={cn(
                  'rounded px-2 py-0.5 text-xs font-bold',
                  value
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                    : 'bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400',
                )}
              >
                {value ? 'Đúng' : 'Sai'}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  if (typeCode === 'grid_in' || typeCode === 'short_answer') {
    const answer = (correctAnswer?.answer as string | undefined) ?? '—';
    return (
      <div className="flex w-fit items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
        <span className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Đáp án chuẩn:</span>
        <span className="text-base font-black text-indigo-700 dark:text-indigo-400">{answer}</span>
      </div>
    );
  }

  return null;
}
