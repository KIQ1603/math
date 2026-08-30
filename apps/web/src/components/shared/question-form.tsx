'use client';

import type {
  Chapter,
  DifficultyLevel,
  Grade,
  LessonParentType,
  QuestionDetail,
  QuestionType,
  QuestionTypeCode,
  TextbookSet,
  Topic,
  TopicGroup,
} from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { Eye, Plus, Tag, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MathContent } from '@/components/shared/math-content';
import { TYPE_BADGE } from '@/components/shared/question-answer-input';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';

const OPTION_LETTERS = 'ABCDEFGH';
const SUB_ITEM_LETTERS = 'abcdefgh';

type ParentMode = 'chapter' | 'topic' | 'none';

export interface QuestionFormPayload {
  questionTypeId: number;
  difficultyLevelId: number;
  // Explicit null (not undefined) when unassigning — undefined would mean
  // "leave the existing chapter/topic untouched" on an edit, not "clear it".
  parentType?: LessonParentType | null;
  parentId?: number | null;
  content: string;
  options?: { options: { id: string; text: string }[] } | { cellCount: number };
  correctAnswer?: Record<string, unknown>;
  solution: string;
}

interface OptionRow {
  id: string;
  text: string;
  correct: boolean;
}

const fieldClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800 outline-none transition-colors focus:border-indigo-500 focus:bg-white focus:ring-1 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-800';

function buildInitialRows(initial?: QuestionDetail): OptionRow[] {
  const opts = initial?.options && 'options' in initial.options ? initial.options.options : [];
  const correct = initial?.correctAnswer as Record<string, unknown> | undefined;
  if (opts.length > 0) {
    return opts.map((o) => ({
      id: o.id,
      text: o.text,
      correct:
        correct?.correctOption === o.id ||
        (Array.isArray(correct?.correctOptions) &&
          (correct!.correctOptions as string[]).includes(o.id)) ||
        correct?.[o.id] === true,
    }));
  }
  return [
    { id: 'A', text: '', correct: false },
    { id: 'B', text: '', correct: false },
  ];
}

function PreviewAnswers({
  selectedType,
  isTrueFalse,
  rows,
  answerText,
}: {
  selectedType: QuestionTypeCode | undefined;
  isTrueFalse: boolean;
  rows: OptionRow[];
  answerText: string;
}) {
  if (selectedType === 'single_choice' || selectedType === 'multiple_choice') {
    return (
      <div className="space-y-2.5">
        {rows.map((row) => (
          <div
            key={row.id}
            className={cn(
              'flex items-center gap-3 rounded-2xl border p-3 transition-all',
              row.correct
                ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-400'
                : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800',
            )}
          >
            <div
              className={cn(
                'h-5 w-5 shrink-0',
                selectedType === 'single_choice' ? 'rounded-full' : 'rounded',
                row.correct ? 'bg-emerald-500' : 'border border-slate-400 dark:border-slate-500',
              )}
            />
            <div className="font-medium">
              {row.id}. {row.text || <span className="italic text-slate-400">Đáp án {row.id}</span>}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (isTrueFalse) {
    return (
      <div className="space-y-2.5">
        {rows.map((row) => (
          <div
            key={row.id}
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800"
          >
            <div>
              <b>{row.id})</b>{' '}
              {row.text || <span className="italic text-slate-400">Mệnh đề {row.id}</span>}
            </div>
            <div className="flex gap-2">
              <span
                className={cn(
                  'rounded-lg border px-3 py-1 text-xs font-bold',
                  row.correct
                    ? 'border-emerald-500 bg-white text-emerald-700 dark:bg-slate-900 dark:text-emerald-400'
                    : 'bg-white text-slate-400 dark:bg-slate-900',
                )}
              >
                Đúng
              </span>
              <span
                className={cn(
                  'rounded-lg border px-3 py-1 text-xs font-bold',
                  !row.correct
                    ? 'border-red-500 bg-white text-red-700 dark:bg-slate-900 dark:text-red-400'
                    : 'bg-white text-slate-400 dark:bg-slate-900',
                )}
              >
                Sai
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (selectedType === 'grid_in') {
    return (
      <div className="flex gap-2">
        {(answerText || '     ').split('').map((_, i) => (
          <div
            key={i}
            className="flex h-14 w-12 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-center font-black text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            {answerText[i] ?? ''}
          </div>
        ))}
      </div>
    );
  }

  if (selectedType === 'short_answer') {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
        Học sinh nhập đáp án... (đáp án đúng: {answerText || '—'})
      </div>
    );
  }

  return (
    <div className="min-h-[120px] rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-400 dark:border-slate-700 dark:bg-slate-800">
      Học sinh nhập bài tự luận...
    </div>
  );
}

export function QuestionForm({
  initialValue,
  onSubmit,
  isSubmitting,
}: {
  initialValue?: QuestionDetail;
  onSubmit: (payload: QuestionFormPayload) => void;
  isSubmitting?: boolean;
}) {
  const questionTypes = useQuery({
    queryKey: ['lookups', 'question-types'],
    queryFn: () => apiClient.get<QuestionType[]>('/question-types'),
  });
  const difficultyLevels = useQuery({
    queryKey: ['lookups', 'difficulty-levels'],
    queryFn: () => apiClient.get<DifficultyLevel[]>('/difficulty-levels'),
  });
  const grades = useQuery({
    queryKey: ['lookups', 'grades'],
    queryFn: () => apiClient.get<Grade[]>('/grades'),
  });
  const textbookSets = useQuery({
    queryKey: ['lookups', 'textbook-sets'],
    queryFn: () => apiClient.get<TextbookSet[]>('/textbook-sets'),
  });
  const chapters = useQuery({
    queryKey: ['lookups', 'chapters'],
    queryFn: () => apiClient.get<Chapter[]>('/chapters'),
  });
  const topicGroups = useQuery({
    queryKey: ['lookups', 'topic-groups'],
    queryFn: () => apiClient.get<TopicGroup[]>('/topic-groups'),
  });
  const topics = useQuery({
    queryKey: ['lookups', 'topics'],
    queryFn: () => apiClient.get<Topic[]>('/topics'),
  });
  const gradeById = new Map((grades.data ?? []).map((g) => [g.id, g]));

  const [questionTypeId, setQuestionTypeId] = useState(initialValue?.questionTypeId ?? 0);
  const [difficultyLevelId, setDifficultyLevelId] = useState(initialValue?.difficultyLevelId ?? 0);

  // "Chương trình" (textbook set, e.g. KNTT/Cánh Diều) → "Chương" (C1) for the
  // SGK branch; "Chủ đề lớn" → "Chủ đề nhỏ" for the Chuyên đề branch. A
  // question can also be left unfiled ("none") — chapter/topic assignment is
  // optional, per docs/define.md: it's a subject-matter tag, not a requirement.
  const [parentMode, setParentMode] = useState<ParentMode>(
    initialValue ? (initialValue.parentType ?? 'none') : 'chapter',
  );
  const [textbookSetId, setTextbookSetId] = useState('');
  const [chapterId, setChapterId] = useState(
    initialValue?.parentType === 'chapter' ? String(initialValue.parentId) : '',
  );
  const [topicGroupId, setTopicGroupId] = useState('');
  const [topicId, setTopicId] = useState(
    initialValue?.parentType === 'topic' ? String(initialValue.parentId) : '',
  );
  const didInitParent = useRef(false);

  // One-time derive the textbook-set/topic-group from the question's saved
  // chapter/topic once the (small, fetched-once) lookup lists land — the
  // question only stores the leaf id, not its ancestors.
  useEffect(() => {
    if (didInitParent.current || !initialValue) return;
    if (initialValue.parentType === 'chapter' && chapters.data) {
      const chapter = chapters.data.find((c) => c.id === initialValue.parentId);
      if (chapter) {
        setTextbookSetId(String(chapter.textbookSetId));
        didInitParent.current = true;
      }
    } else if (initialValue.parentType === 'topic' && topics.data) {
      const topic = topics.data.find((t) => t.id === initialValue.parentId);
      if (topic) {
        setTopicGroupId(String(topic.topicGroupId));
        didInitParent.current = true;
      }
    }
  }, [initialValue, chapters.data, topics.data]);

  const [content, setContent] = useState(initialValue?.content ?? '');
  const [solution, setSolution] = useState(initialValue?.solution ?? '');
  // Shared by short_answer and grid_in — both store their correct answer as { answer: string }.
  const [answerText, setAnswerText] = useState(
    (initialValue?.correctAnswer as { answer?: string } | undefined)?.answer ?? '',
  );
  const [rows, setRows] = useState<OptionRow[]>(() => buildInitialRows(initialValue));

  const selectedType = questionTypes.data?.find((t) => t.id === questionTypeId)?.code as
    QuestionTypeCode | undefined;
  const isChoiceType = selectedType === 'single_choice' || selectedType === 'multiple_choice';
  const isTrueFalse = selectedType === 'true_false';
  const letters = isTrueFalse ? SUB_ITEM_LETTERS : OPTION_LETTERS;

  // Re-key rows when switching between choice-type and true_false so ids match convention (A/B vs a/b).
  useEffect(() => {
    if (!isChoiceType && !isTrueFalse) return;
    setRows((prev) => prev.map((r, i) => ({ ...r, id: letters[i] ?? r.id })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedType]);

  function addRow() {
    setRows((prev) => [
      ...prev,
      { id: letters[prev.length] ?? String(prev.length), text: '', correct: false },
    ]);
  }
  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, id: letters[i] })));
  }
  function updateRowText(index: number, text: string) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, text } : r)));
  }
  function setSingleCorrect(index: number) {
    setRows((prev) => prev.map((r, i) => ({ ...r, correct: i === index })));
  }
  function toggleMultipleCorrect(index: number) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, correct: !r.correct } : r)));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    let options: QuestionFormPayload['options'];
    let correctAnswer: QuestionFormPayload['correctAnswer'];

    if (isChoiceType) {
      options = { options: rows.map(({ id, text }) => ({ id, text })) };
      correctAnswer =
        selectedType === 'single_choice'
          ? { correctOption: rows.find((r) => r.correct)?.id }
          : { correctOptions: rows.filter((r) => r.correct).map((r) => r.id) };
    } else if (isTrueFalse) {
      options = { options: rows.map(({ id, text }) => ({ id, text })) };
      correctAnswer = Object.fromEntries(rows.map((r) => [r.id, r.correct]));
    } else if (selectedType === 'short_answer') {
      correctAnswer = { answer: answerText };
    } else if (selectedType === 'grid_in') {
      correctAnswer = { answer: answerText };
      // cellCount is always derived from the answer itself so it can never drift out of sync.
      options = { cellCount: answerText.length };
    }

    onSubmit({
      questionTypeId,
      difficultyLevelId,
      parentType: parentMode === 'none' ? null : parentMode,
      parentId:
        parentMode === 'chapter'
          ? Number(chapterId)
          : parentMode === 'topic'
            ? Number(topicId)
            : null,
      content,
      options,
      correctAnswer,
      solution,
      // ownerScope omitted — backend defaults to 'teacher' (private to the
      // creator); this form is teacher-only, 'system' is admin-only.
    });
  }

  const typeBadge = selectedType ? TYPE_BADGE[selectedType] : undefined;

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Below the lg breakpoint the preview stacks after this entire form,
          which is long enough that it's easy to miss it's there at all — a
          quick-jump link makes it findable without scrolling past everything. */}
      <a
        href="#question-preview"
        className="flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-bold text-indigo-700 lg:hidden dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-400"
      >
        <Eye className="h-4 w-4" /> Xem trước câu hỏi
      </a>
      <div className="space-y-6 lg:col-span-7">
        {/* Classification */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-[#1e293b]">
          <div className="mb-5 flex items-center gap-2">
            <Tag className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-white">
              Phân loại & Thuộc tính
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">Loại câu hỏi</label>
              <select
                value={questionTypeId || ''}
                onChange={(e) => setQuestionTypeId(Number(e.target.value))}
                required
                className={cn(
                  fieldClass,
                  'border-indigo-200 bg-indigo-50 font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-400',
                )}
              >
                <option value="" disabled>
                  Chọn loại câu hỏi
                </option>
                {questionTypes.data?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {TYPE_BADGE[t.code]?.label ?? t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">Mức độ</label>
              <select
                value={difficultyLevelId || ''}
                onChange={(e) => setDifficultyLevelId(Number(e.target.value))}
                required
                className={fieldClass}
              >
                <option value="" disabled>
                  Chọn mức độ
                </option>
                {difficultyLevels.data?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">
                Thuộc về (không bắt buộc)
              </label>
              <select
                value={parentMode}
                onChange={(e) => setParentMode(e.target.value as ParentMode)}
                className={fieldClass}
              >
                <option value="chapter">Chương (theo SGK)</option>
                <option value="topic">Chủ đề (Chuyên đề)</option>
                <option value="none">Không gán chương trình nào</option>
              </select>
            </div>
          </div>

          {parentMode === 'chapter' && (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">
                  Chương trình (SGK)
                </label>
                <select
                  value={textbookSetId}
                  onChange={(e) => {
                    setTextbookSetId(e.target.value);
                    setChapterId('');
                  }}
                  required
                  className={fieldClass}
                >
                  <option value="" disabled>
                    Chọn chương trình
                  </option>
                  {textbookSets.data?.map((ts) => (
                    <option key={ts.id} value={ts.id}>
                      {gradeById.get(ts.gradeId)?.name ?? ''} - {ts.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">Chương</label>
                <select
                  value={chapterId}
                  onChange={(e) => setChapterId(e.target.value)}
                  required
                  disabled={!textbookSetId}
                  className={fieldClass}
                >
                  <option value="" disabled>
                    Chọn chương
                  </option>
                  {chapters.data
                    ?.filter((c) => c.textbookSetId === Number(textbookSetId))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}

          {parentMode === 'topic' && (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">Chủ đề lớn</label>
                <select
                  value={topicGroupId}
                  onChange={(e) => {
                    setTopicGroupId(e.target.value);
                    setTopicId('');
                  }}
                  required
                  className={fieldClass}
                >
                  <option value="" disabled>
                    Chọn chủ đề lớn
                  </option>
                  {topicGroups.data?.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">Chủ đề nhỏ</label>
                <select
                  value={topicId}
                  onChange={(e) => setTopicId(e.target.value)}
                  required
                  disabled={!topicGroupId}
                  className={fieldClass}
                >
                  <option value="" disabled>
                    Chọn chủ đề nhỏ
                  </option>
                  {topics.data
                    ?.filter((t) => t.topicGroupId === Number(topicGroupId))
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}

          {parentMode === 'none' && (
            <p className="mt-4 text-xs text-slate-400 dark:text-slate-500">
              Câu hỏi sẽ không thuộc chương/chủ đề nào — vẫn tìm được qua bộ lọc loại câu hỏi, mức
              độ, hoặc từ khóa.
            </p>
          )}
        </div>

        {/* Content */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-[#1e293b]">
          <h3 className="mb-1 text-sm font-black uppercase tracking-wider text-slate-800 dark:text-white">
            Nội dung câu hỏi
          </h3>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Hỗ trợ LaTeX — bọc công thức trong $...$ (inline) hoặc $$...$$ (khối)
          </p>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nhập nội dung câu hỏi, vd: Tính đạo hàm của $y = x^2 + 3x$"
            required
            rows={4}
            className={cn(fieldClass, 'font-mono')}
          />
        </div>

        {/* Answer config */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-[#1e293b]">
          <h3 className="mb-5 text-sm font-black uppercase tracking-wider text-slate-800 dark:text-white">
            Cấu hình đáp án
          </h3>

          {(isChoiceType || isTrueFalse) && (
            <div className="flex flex-col gap-2.5">
              {rows.map((row, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-6 shrink-0 font-mono text-sm text-slate-400 dark:text-slate-500">{row.id}.</span>
                  <input
                    value={row.text}
                    onChange={(e) => updateRowText(i, e.target.value)}
                    required
                    placeholder={`Đáp án ${row.id}`}
                    className={cn(fieldClass, 'flex-1')}
                  />
                  {isTrueFalse ? (
                    <select
                      value={row.correct ? 'true' : 'false'}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r, ri) =>
                            ri === i ? { ...r, correct: e.target.value === 'true' } : r,
                          ),
                        )
                      }
                      className={cn(fieldClass, 'w-28')}
                    >
                      <option value="true">Đúng</option>
                      <option value="false">Sai</option>
                    </select>
                  ) : selectedType === 'single_choice' ? (
                    <label className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-slate-600 dark:text-slate-300">
                      <input
                        type="radio"
                        checked={row.correct}
                        onChange={() => setSingleCorrect(i)}
                      />{' '}
                      Đúng
                    </label>
                  ) : (
                    <label className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={row.correct}
                        onChange={() => toggleMultipleCorrect(i)}
                      />{' '}
                      Đúng
                    </label>
                  )}
                  {!isTrueFalse && rows.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeRow(i)}
                      aria-label="Xóa"
                      className="text-slate-400 hover:text-red-500 dark:text-slate-500 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={addRow}
                className="mt-1 flex w-fit items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
              >
                <Plus className="h-3.5 w-3.5" /> Thêm {isTrueFalse ? 'ý' : 'đáp án'}
              </button>
            </div>
          )}

          {selectedType === 'short_answer' && (
            <div>
              <label className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">Đáp số đúng</label>
              <input
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                required
                className={fieldClass}
              />
            </div>
          )}

          {selectedType === 'grid_in' && (
            <div>
              <label className="mb-2 block text-xs font-bold text-slate-500 dark:text-slate-400">
                Đáp số đúng (mỗi ký tự sẽ là 1 ô cho học sinh điền)
              </label>
              <input
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Ví dụ: 4.15"
                required
                className={fieldClass}
              />
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {answerText
                  ? `Học sinh sẽ thấy ${answerText.length} ô để điền. Dấu "." và "," được coi là như nhau khi chấm.`
                  : 'Dấu "." và "," được coi là như nhau khi chấm điểm.'}
              </p>
            </div>
          )}

          {selectedType === 'essay' && (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Câu tự luận không có đáp án cố định — giáo viên chấm điểm thủ công dựa vào lời giải
              bên dưới.
            </p>
          )}

          {!selectedType && (
            <p className="text-sm text-slate-400 dark:text-slate-500">Chọn loại câu hỏi ở trên trước.</p>
          )}
        </div>

        {/* Solution */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-[#1e293b]">
          <h3 className="mb-4 text-sm font-black uppercase tracking-wider text-slate-800 dark:text-white">
            Lời giải / Hướng dẫn
          </h3>
          <textarea
            value={solution}
            onChange={(e) => setSolution(e.target.value)}
            required
            rows={4}
            className={cn(fieldClass, 'font-mono')}
          />
        </div>

        {/* Sticky so the submit action stays reachable without scrolling to
            the very bottom of what can be a long, multi-section form. */}
        <div className="sticky bottom-4 z-10 flex items-center justify-end rounded-2xl border border-slate-200 bg-white/95 px-5 py-3 shadow-lg shadow-slate-200/60 backdrop-blur-sm dark:border-slate-700 dark:bg-[#1e293b]/[0.95] dark:shadow-black/30">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:shadow-black/30"
          >
            {isSubmitting ? 'Đang lưu...' : 'Lưu câu hỏi'}
          </button>
        </div>
      </div>

      {/* Live preview */}
      <div id="question-preview" className="scroll-mt-20 lg:col-span-5">
        <div className="lg:sticky lg:top-24">
          <div className="mb-4 flex items-center gap-2">
            <Eye className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-white">
              Xem trước
            </h3>
          </div>
          <div className="rounded-[32px] border border-slate-200 bg-white p-8 shadow-2xl shadow-slate-200/60 dark:border-slate-700 dark:bg-slate-900/40 dark:shadow-none">
            <div className="mb-5 flex flex-wrap items-center gap-2 border-b border-slate-100 pb-5 dark:border-slate-700">
              <div className="text-xl font-black text-slate-800 dark:text-white">Câu hỏi</div>
              {typeBadge && (
                <span
                  className={cn(
                    'rounded-lg px-3 py-1 text-xs font-black uppercase',
                    typeBadge.className,
                  )}
                >
                  {typeBadge.label}
                </span>
              )}
            </div>
            <div className="preview-box mb-5 whitespace-pre-wrap text-[17px] leading-8 text-slate-800 dark:text-slate-100">
              {content ? (
                <MathContent text={content} />
              ) : (
                <span className="italic text-slate-400">(Chưa có nội dung)</span>
              )}
            </div>
            <PreviewAnswers
              selectedType={selectedType}
              isTrueFalse={isTrueFalse}
              rows={rows}
              answerText={answerText}
            />
          </div>
        </div>
      </div>
    </form>
  );
}
