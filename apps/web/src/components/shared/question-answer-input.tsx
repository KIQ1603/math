'use client';

import type { QuestionTypeCode, SafeQuestion } from '@mathverse/shared-types';
import { Bold, Calculator, Check, Grid3x3, ImagePlus, PenSquare } from 'lucide-react';
import { useRef } from 'react';
import { MathContent } from '@/components/shared/math-content';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

export type AnswerValue =
  | { selectedOption: string }
  | { selectedOptions: string[] }
  | { answer: string }
  | { text: string }
  | Record<string, boolean>;

export const TYPE_BADGE: Record<QuestionTypeCode, { label: string; className: string }> = {
  single_choice: { label: 'Chọn 1 đáp án', className: 'bg-blue-100 text-blue-700' },
  multiple_choice: { label: 'Chọn nhiều đáp án', className: 'bg-purple-100 text-purple-700' },
  true_false: { label: 'Đúng / Sai', className: 'bg-teal-100 text-teal-700' },
  short_answer: { label: 'Điền đáp số', className: 'bg-indigo-100 text-indigo-700' },
  grid_in: { label: 'Điền theo ô', className: 'bg-cyan-100 text-cyan-700' },
  essay: { label: 'Tự luận', className: 'bg-gray-800 text-white' },
};

export const DIFFICULTY_BADGE: Record<string, { className: string }> = {
  nhan_biet: { className: 'bg-emerald-100 text-emerald-700' },
  thong_hieu: { className: 'bg-yellow-100 text-yellow-700' },
  van_dung: { className: 'bg-orange-100 text-orange-700' },
  van_dung_cao: { className: 'bg-red-100 text-red-700' },
};

/** Grayscale-only variant used in exams — mirrors the graduated black/white
 * difficulty scale from templateUI/Student/exam-form.html, kept distinct
 * from the colorful practice/assignment badges. */
const EXAM_DIFFICULTY_BADGE: Record<string, { className: string }> = {
  nhan_biet: { className: 'border border-gray-200 bg-gray-100 text-gray-600' },
  thong_hieu: { className: 'border border-gray-200 bg-gray-100 text-gray-700' },
  van_dung: { className: 'border border-gray-200 bg-gray-100 text-gray-800' },
  van_dung_cao: { className: 'border border-gray-800 bg-gray-800 text-white' },
};

/** Colored "loại câu hỏi" + "mức độ" chips — render in the question card header, matching the type/level color legend used across the exam-taking mockups. */
export function QuestionMetaBadges({
  question,
  variant = 'default',
}: {
  question: SafeQuestion;
  variant?: 'default' | 'exam';
}) {
  if (variant === 'exam') {
    const difficulty = EXAM_DIFFICULTY_BADGE[question.difficultyLevel.code];
    return (
      <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[10px] font-medium md:text-xs',
            difficulty?.className ?? 'border border-gray-200 bg-gray-100 text-gray-600',
          )}
        >
          {question.difficultyLevel.name}
        </span>
        {question.questionType.code === 'essay' && (
          <span className="flex items-center gap-1 rounded-md border border-line bg-card px-2 py-0.5 text-[10px] text-muted md:text-xs">
            <PenSquare className="h-3 w-3" /> Tự luận
          </span>
        )}
        {question.questionType.code === 'grid_in' && (
          <span className="flex items-center gap-1 rounded-md border border-line bg-card px-2 py-0.5 text-[10px] text-muted md:text-xs">
            <Grid3x3 className="h-3 w-3" /> Điền ô
          </span>
        )}
      </div>
    );
  }

  const type = TYPE_BADGE[question.questionType.code];
  const difficulty = DIFFICULTY_BADGE[question.difficultyLevel.code];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={cn('rounded px-2 py-0.5 text-[11px] font-bold', type.className)}>
        {type.label}
      </span>
      <span
        className={cn(
          'rounded px-2 py-0.5 text-[11px] font-bold',
          difficulty?.className ?? 'bg-bg2 text-muted',
        )}
      >
        {question.difficultyLevel.name}
      </span>
    </div>
  );
}

/** Renders the answer widget appropriate for a question's type — shared by
 * practice/assignment/exam taking screens so they grade identically to how
 * the backend's gradeAnswer() expects each shape. */
export function QuestionAnswerInput({
  question,
  value,
  onChange,
  variant = 'default',
}: {
  question: SafeQuestion;
  value: AnswerValue | undefined;
  onChange: (value: AnswerValue) => void;
  variant?: 'default' | 'exam';
}) {
  const optionsData = question.options;
  // Defensive: `options` is only trusted DB-side to be "some JSON object" for
  // this question's row (see CreateQuestionDto), not that its shape actually
  // matches `questionType.code` — a mismatched/corrupt row (e.g. `{}` or a
  // stray `{cellCount}` shape on a choice question) must degrade to a clear
  // inline error instead of crashing the whole exam via `.map()` on non-array.
  const rawOptions = optionsData && 'options' in optionsData ? optionsData.options : [];
  const options = Array.isArray(rawOptions) ? rawOptions : [];
  const rawCellCount = optionsData && 'cellCount' in optionsData ? optionsData.cellCount : 0;
  const cellCount = typeof rawCellCount === 'number' && rawCellCount > 0 ? rawCellCount : 0;
  const exam = variant === 'exam';
  const cellRefs = useRef<Array<HTMLInputElement | null>>([]);

  const needsOptions = ['single_choice', 'multiple_choice', 'true_false'].includes(
    question.questionType.code,
  );
  if (needsOptions && options.length === 0) {
    return (
      <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
        Câu hỏi này bị lỗi dữ liệu đáp án và không thể hiển thị. Vui lòng báo giáo viên/quản trị
        viên để kiểm tra lại câu hỏi #{question.id}.
      </p>
    );
  }

  if (question.questionType.code === 'single_choice') {
    const selected = (value as { selectedOption?: string } | undefined)?.selectedOption;
    return (
      <div
        className={
          exam ? 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:gap-3' : 'flex flex-col gap-2'
        }
      >
        {options.map((opt, idx) => {
          const checked = selected === opt.id;
          return (
            <label
              key={opt.id}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 text-sm transition-colors',
                exam
                  ? checked
                    ? 'border-ink bg-bg2 font-bold text-ink'
                    : 'border-line text-ink hover:bg-bg2'
                  : checked
                    ? 'border-accent bg-accent/5 font-semibold text-ink'
                    : 'border-line text-ink hover:bg-bg2',
              )}
            >
              <input
                type="radio"
                name={`q-${question.id}`}
                checked={checked}
                onChange={() => onChange({ selectedOption: opt.id })}
                className="sr-only"
              />
              <span
                className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all',
                  exam
                    ? checked
                      ? 'border-[5px] border-ink'
                      : 'border-line'
                    : checked
                      ? 'border-accent bg-accent'
                      : 'border-line',
                )}
              >
                {!exam && checked && <span className="h-2 w-2 rounded-full bg-white" />}
              </span>
              <MathContent
                text={exam ? `${String.fromCharCode(65 + idx)}. ${opt.text}` : opt.text}
              />
            </label>
          );
        })}
      </div>
    );
  }

  if (question.questionType.code === 'multiple_choice') {
    const selected = (value as { selectedOptions?: string[] } | undefined)?.selectedOptions ?? [];
    return (
      <div
        className={
          exam ? 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:gap-3' : 'flex flex-col gap-2'
        }
      >
        {options.map((opt, idx) => {
          const checked = selected.includes(opt.id);
          return (
            <label
              key={opt.id}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 text-sm transition-colors',
                exam
                  ? checked
                    ? 'border-ink bg-bg2 font-bold text-ink'
                    : 'border-line text-ink hover:bg-bg2'
                  : checked
                    ? 'border-purple-500 bg-purple-50 font-semibold text-ink'
                    : 'border-line text-ink hover:bg-bg2',
              )}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) =>
                  onChange({
                    selectedOptions: e.target.checked
                      ? [...selected, opt.id]
                      : selected.filter((id) => id !== opt.id),
                  })
                }
                className="sr-only"
              />
              <span
                className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2',
                  exam
                    ? checked
                      ? 'border-ink bg-ink'
                      : 'border-line'
                    : checked
                      ? 'border-purple-500 bg-purple-500'
                      : 'border-line',
                )}
              >
                {checked && <Check className="h-3.5 w-3.5 text-white" />}
              </span>
              <MathContent
                text={exam ? `${String.fromCharCode(65 + idx)}. ${opt.text}` : opt.text}
              />
            </label>
          );
        })}
      </div>
    );
  }

  if (question.questionType.code === 'true_false') {
    const current = (value as Record<string, boolean> | undefined) ?? {};
    // Clicking the already-chosen button clears that statement again.
    const setStatement = (id: string, choice: boolean) => {
      const next = { ...current };
      if (next[id] === choice) delete next[id];
      else next[id] = choice;
      onChange(next);
    };
    return (
      <div className="flex flex-col gap-2">
        {options.map((opt) => (
          <div
            key={opt.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 text-sm"
          >
            <MathContent text={opt.text} className="text-ink" />
            <div className="flex shrink-0 gap-1.5">
              <button
                type="button"
                onClick={() => setStatement(opt.id, true)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-bold transition-colors',
                  current[opt.id] === true
                    ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                    : 'bg-bg2 text-muted hover:bg-line/40',
                )}
              >
                Đúng
              </button>
              <button
                type="button"
                onClick={() => setStatement(opt.id, false)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-bold transition-colors',
                  current[opt.id] === false
                    ? 'bg-red-500 text-white shadow-sm shadow-red-500/30'
                    : 'bg-bg2 text-muted hover:bg-line/40',
                )}
              >
                Sai
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (question.questionType.code === 'grid_in') {
    if (cellCount === 0) {
      return (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
          Câu hỏi này bị lỗi dữ liệu đáp án và không thể hiển thị. Vui lòng báo giáo viên/quản trị
          viên để kiểm tra lại câu hỏi #{question.id}.
        </p>
      );
    }
    const current = (value as { answer?: string } | undefined)?.answer ?? '';
    const cells = Array.from({ length: cellCount }, (_, i) => current[i] ?? '');

    function setCell(i: number, char: string) {
      const next = cells.slice();
      next[i] = char;
      onChange({ answer: next.join('') });
    }

    return (
      <div className="flex flex-wrap gap-2">
        {cells.map((ch, i) => (
          <input
            key={i}
            ref={(el) => {
              cellRefs.current[i] = el;
            }}
            value={ch}
            maxLength={1}
            inputMode="text"
            onChange={(e) => {
              const raw = e.target.value;
              const char = raw.slice(-1);
              setCell(i, char);
              if (char && i < cellCount - 1) cellRefs.current[i + 1]?.focus();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !cells[i] && i > 0) {
                cellRefs.current[i - 1]?.focus();
              }
              if (e.key === 'ArrowLeft' && i > 0) cellRefs.current[i - 1]?.focus();
              if (e.key === 'ArrowRight' && i < cellCount - 1) cellRefs.current[i + 1]?.focus();
            }}
            className={cn(
              'h-11 w-10 rounded-xl border-2 bg-bg2 text-center text-lg font-bold text-ink transition-colors focus-visible:outline-none md:h-12 md:w-11',
              exam
                ? 'border-line bg-card focus-visible:border-ink'
                : 'border-line focus-visible:border-accent',
            )}
          />
        ))}
      </div>
    );
  }

  if (question.questionType.code === 'essay') {
    const text = (value as { text?: string } | undefined)?.text ?? '';
    if (exam) {
      return (
        <div className="overflow-hidden rounded-lg border border-line bg-card shadow-sm transition-all focus-within:border-ink focus-within:ring-1 focus-within:ring-ink">
          <div className="hide-scrollbar flex items-center gap-1 overflow-x-auto border-b border-line bg-bg2 p-2">
            <button
              type="button"
              title="Chèn công thức toán"
              className="shrink-0 rounded p-1.5 text-muted transition-colors hover:bg-line/40 hover:text-ink md:p-2"
            >
              <Calculator className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="In đậm"
              className="shrink-0 rounded p-1.5 text-muted transition-colors hover:bg-line/40 hover:text-ink md:p-2"
            >
              <Bold className="h-4 w-4" />
            </button>
            <div className="mx-1 h-4 w-px shrink-0 bg-line" />
            <button
              type="button"
              title="Chèn hình ảnh"
              className="shrink-0 rounded p-1.5 text-muted transition-colors hover:bg-line/40 hover:text-ink md:p-2"
            >
              <ImagePlus className="h-4 w-4" />
            </button>
          </div>
          <Textarea
            value={text}
            onChange={(e) => onChange({ text: e.target.value })}
            rows={6}
            placeholder="Trình bày lời giải vào đây..."
            className="min-h-[160px] rounded-none border-0 bg-card focus-visible:ring-0"
          />
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-muted">
          <PenSquare className="h-3.5 w-3.5" /> Trình bày lời giải
        </div>
        <Textarea
          value={text}
          onChange={(e) => onChange({ text: e.target.value })}
          rows={5}
          placeholder="Trình bày lời giải..."
        />
      </div>
    );
  }

  // short_answer
  const answer = (value as { answer?: string } | undefined)?.answer ?? '';
  return (
    <input
      value={answer}
      onChange={(e) => onChange({ answer: e.target.value })}
      placeholder="Nhập đáp số..."
      className="h-11 w-full max-w-xs rounded-xl border-2 border-line bg-bg2 px-4 text-center text-base font-bold text-ink focus-visible:border-accent focus-visible:outline-none"
    />
  );
}
