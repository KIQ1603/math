'use client';

import type {
  DifficultyLevel,
  PaginatedResult,
  QuestionDetail,
  QuestionListItem,
  QuestionOption,
  QuestionType,
} from '@mathverse/shared-types';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckSquare, Library, ListPlus, PenLine, Search, Sparkles, Square, Upload } from 'lucide-react';
import { useState } from 'react';
import { MathContent } from '@/components/shared/math-content';
import { DIFFICULTY_BADGE, TYPE_BADGE } from '@/components/shared/question-answer-input';
import { AnswerPreview } from '@/components/shared/question-answer-preview';
import { QuestionForm, type QuestionFormPayload } from '@/components/shared/question-form';
import { parseBulkQuestions, type BulkParseResult } from '@/lib/bulk-question-parser';
import { ApiError, apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';

function BankPicker({
  excludeIds,
  attachQuestion,
  ownerScope,
}: {
  excludeIds: number[];
  attachQuestion: (questionId: number) => Promise<unknown>;
  /** Admin's library-exam pool must only ever pull ownerScope='system' questions —
   * omitted (default) preserves the teacher/assignment behavior of browsing
   * system + this teacher's own private bank, never another teacher's. */
  ownerScope?: 'system' | 'teacher';
}) {
  const [search, setSearch] = useState('');
  // '' means "any" for both — kept as string state since <select> values are
  // always strings; parsed to a number (or dropped) when building the query.
  const [typeFilter, setTypeFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  // Only meaningful when the caller doesn't already force one ownerScope —
  // e.g. admin's exam pool always passes ownerScope="system" and this filter
  // stays hidden for it, since picking anything else would be a no-op.
  const [sourceFilter, setSourceFilter] = useState<'all' | 'system' | 'mine'>('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set());
  const [isAttaching, setIsAttaching] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const questionTypes = useQuery({
    queryKey: ['lookups', 'question-types'],
    queryFn: () => apiClient.get<QuestionType[]>('/question-types'),
  });
  const difficultyLevels = useQuery({
    queryKey: ['lookups', 'difficulty-levels'],
    queryFn: () => apiClient.get<DifficultyLevel[]>('/difficulty-levels'),
  });
  const typeById = new Map((questionTypes.data ?? []).map((t) => [t.id, t]));
  const difficultyById = new Map((difficultyLevels.data ?? []).map((d) => [d.id, d]));

  const hasActiveFilter = !!search || !!typeFilter || !!difficultyFilter || sourceFilter !== 'all';
  function clearFilters() {
    setSearch('');
    setTypeFilter('');
    setDifficultyFilter('');
    setSourceFilter('all');
  }

  // Not mine=true by default — a teacher can pick from the admin-authored
  // system bank too, not just their own questions (the backend already
  // scopes this to system OR this teacher's own, never another teacher's
  // private ones). sourceFilter narrows that further when the caller leaves
  // ownerScope unset.
  const questions = useQuery({
    queryKey: ['questions', 'import-picker', search, ownerScope, typeFilter, difficultyFilter, sourceFilter],
    queryFn: () => {
      const qs = new URLSearchParams();
      qs.set('limit', '100');
      if (search) qs.set('search', search);
      if (typeFilter) qs.set('questionTypeId', typeFilter);
      if (difficultyFilter) qs.set('difficultyLevelId', difficultyFilter);
      if (ownerScope) {
        qs.set('ownerScope', ownerScope);
      } else if (sourceFilter === 'system') {
        qs.set('ownerScope', 'system');
      } else if (sourceFilter === 'mine') {
        qs.set('mine', 'true');
      }
      return apiClient.get<PaginatedResult<QuestionListItem>>(`/questions?${qs.toString()}`);
    },
  });
  const available = (questions.data?.data ?? []).filter((q) => !excludeIds.includes(q.id));

  const detail = useQuery({
    queryKey: queryKeys.questions.detail(selectedId ?? 0),
    queryFn: () => apiClient.get<QuestionDetail>(`/questions/${selectedId}`),
    enabled: selectedId !== null,
  });

  const options =
    detail.data?.options && 'options' in detail.data.options
      ? (detail.data.options.options as QuestionOption[])
      : [];

  async function handleAttach() {
    if (!selectedId) return;
    setIsAttaching(true);
    setError(null);
    try {
      await attachQuestion(selectedId);
      setSelectedId(null);
      setCheckedIds((prev) => {
        const next = new Set(prev);
        next.delete(selectedId);
        return next;
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thêm được câu hỏi');
    } finally {
      setIsAttaching(false);
    }
  }

  function toggleChecked(id: number) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleAttachChecked() {
    const ids = Array.from(checkedIds);
    if (ids.length === 0) return;
    setError(null);
    setBulkProgress({ done: 0, total: ids.length });
    for (const id of ids) {
      try {
        await attachQuestion(id);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Không thêm được một số câu hỏi');
      }
      setBulkProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
    }
    setCheckedIds(new Set());
    setBulkProgress(null);
  }

  return (
    <div className="flex flex-col gap-4">
      {checkedIds.size > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 dark:border-indigo-500/30 dark:bg-indigo-500/10">
          <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400">
            Đã chọn {checkedIds.size} câu hỏi
          </span>
          <button
            type="button"
            onClick={handleAttachChecked}
            disabled={!!bulkProgress}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            <ListPlus className="h-3.5 w-3.5" />
            {bulkProgress
              ? `Đang thêm... (${bulkProgress.done}/${bulkProgress.total})`
              : `Thêm ${checkedIds.size} câu đã chọn`}
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <div className="relative mb-3">
            <Search className="absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm trong ngân hàng câu hỏi (của bạn + hệ thống)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none focus:border-indigo-500 focus:bg-white focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
            />
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-600 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <option value="">Mọi loại câu hỏi</option>
              {questionTypes.data?.map((t) => (
                <option key={t.id} value={t.id}>
                  {TYPE_BADGE[t.code]?.label ?? t.name}
                </option>
              ))}
            </select>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-600 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <option value="">Mọi mức độ</option>
              {difficultyLevels.data?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            {!ownerScope && (
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as 'all' | 'system' | 'mine')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-600 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <option value="all">Hệ thống + của tôi</option>
                <option value="system">Chỉ hệ thống</option>
                <option value="mine">Chỉ của tôi</option>
              </select>
            )}
            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Xoá lọc
              </button>
            )}
          </div>
          <div className="flex max-h-[480px] flex-col gap-2 overflow-y-auto pr-1">
            {questions.isLoading && <p className="text-sm text-slate-400">Đang tải...</p>}
            {available.length === 0 && !questions.isLoading && (
              <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-400 dark:border-slate-600">
                {hasActiveFilter
                  ? 'Không có câu hỏi phù hợp với bộ lọc hiện tại.'
                  : 'Không có câu hỏi phù hợp trong ngân hàng câu hỏi.'}
              </p>
            )}
            {available.map((q) => {
              const type = typeById.get(q.questionTypeId);
              const difficulty = difficultyById.get(q.difficultyLevelId);
              const isSelected = q.id === selectedId;
              const isChecked = checkedIds.has(q.id);
              return (
                <div
                  key={q.id}
                  className={cn(
                    'flex items-start gap-2 rounded-xl border p-3 transition-colors',
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10'
                      : 'border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-indigo-500/40 dark:hover:bg-slate-800',
                  )}
                >
                  <button
                    type="button"
                    aria-label={isChecked ? 'Bỏ chọn' : 'Chọn'}
                    onClick={() => toggleChecked(q.id)}
                    className="mt-0.5 shrink-0 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                  >
                    {isChecked ? (
                      <CheckSquare className="h-[18px] w-[18px] text-indigo-600 dark:text-indigo-400" />
                    ) : (
                      <Square className="h-[18px] w-[18px]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedId(q.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold text-slate-400">#Q{q.id}</span>
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 text-[9px] font-bold uppercase',
                          q.ownerScope === 'system'
                            ? 'bg-purple-100 text-purple-700 dark:bg-purple-500/10 dark:text-purple-400'
                            : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400',
                        )}
                      >
                        {q.ownerScope === 'system' ? 'Hệ thống' : 'Của tôi'}
                      </span>
                      {type && (
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[9px] font-bold uppercase',
                            TYPE_BADGE[type.code]?.className ?? 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
                          )}
                        >
                          {TYPE_BADGE[type.code]?.label ?? type.name}
                        </span>
                      )}
                      {difficulty && (
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[9px] font-bold uppercase',
                            DIFFICULTY_BADGE[difficulty.code]?.className ??
                              'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
                          )}
                        >
                          {difficulty.name}
                        </span>
                      )}
                    </div>
                    <div className="line-clamp-2 text-sm text-slate-700 dark:text-slate-200">
                      <MathContent text={q.content} />
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          {!selectedId && (
            <div className="flex h-full min-h-[200px] items-center justify-center rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-400 dark:border-slate-600">
              Chọn một câu hỏi bên trái để xem trước, hoặc tick nhiều câu để thêm hàng loạt.
            </div>
          )}
          {selectedId && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/50">
              {detail.isLoading && <p className="text-sm text-slate-400">Đang tải...</p>}
              {detail.data && (
                <>
                  <div className="mb-3 text-sm font-medium text-slate-800 dark:text-slate-100">
                    <MathContent text={detail.data.content} />
                  </div>
                  {detail.data.questionTypeId && (
                    <AnswerPreview
                      typeCode={typeById.get(detail.data.questionTypeId)?.code ?? ''}
                      options={options}
                      correctAnswer={detail.data.correctAnswer}
                    />
                  )}
                  {detail.data.solution && (
                    <div className="mt-3 rounded-lg bg-emerald-50/50 p-3 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-400">
                      <span className="font-bold">Lời giải: </span>
                      <MathContent text={detail.data.solution} />
                    </div>
                  )}
                  {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
                  <button
                    onClick={handleAttach}
                    disabled={isAttaching}
                    className="mt-4 w-full rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:shadow-none"
                  >
                    {isAttaching ? 'Đang thêm...' : 'Thêm vào bài'}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CreateAndAttach({
  attachQuestion,
  ownerScope,
}: {
  attachQuestion: (questionId: number) => Promise<unknown>;
  ownerScope?: 'system' | 'teacher';
}) {
  const [error, setError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [justAdded, setJustAdded] = useState(false);

  const mutation = useMutation({
    mutationFn: async (payload: QuestionFormPayload) => {
      const created = await apiClient.post<QuestionDetail>('/questions', {
        ...payload,
        ...(ownerScope ? { ownerScope } : {}),
      });
      await attachQuestion(created.id);
    },
    onSuccess: () => {
      setError(null);
      setJustAdded(true);
      setResetKey((k) => k + 1);
      setTimeout(() => setJustAdded(false), 2500);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không thêm được câu hỏi'),
  });

  return (
    <div>
      {justAdded && (
        <p className="mb-3 rounded-xl bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
          Đã thêm câu hỏi vào bài! Bạn có thể soạn tiếp câu tiếp theo.
        </p>
      )}
      {error && <p className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <QuestionForm
        key={resetKey}
        onSubmit={(payload) => mutation.mutate(payload)}
        isSubmitting={mutation.isPending}
      />
    </div>
  );
}

/** Admin-only — calls the AI content-generation endpoint and hands the raw
 * generated text off to whoever's rendering this (BulkPasteImporter's own
 * textarea), which then goes through the exact same "Xem trước" parse step
 * as manually-pasted text before anything is actually created. */
function AiGenerateQuestionsBlock({ onGenerated }: { onGenerated: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [count, setCount] = useState(5);

  const generate = useMutation({
    mutationFn: () =>
      apiClient.post<{ text: string }>('/admin/ai-content/questions', { prompt, count }),
    onSuccess: (data) => {
      onGenerated(data.text);
      setOpen(false);
    },
    meta: { errorMessage: 'Không tạo được câu hỏi bằng AI' },
  });

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 self-start rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-400 dark:hover:bg-indigo-500/20"
      >
        <Sparkles className="h-3.5 w-3.5" /> Tạo bằng AI
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/5">
      <div className="flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-400">
        <Sparkles className="h-3.5 w-3.5" /> Tạo câu hỏi bằng AI
      </div>
      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        rows={3}
        placeholder="Mô tả câu hỏi cần tạo, VD: Câu hỏi trắc nghiệm về định lý Pytago, lớp 8, mức độ thông hiểu..."
        className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
      />
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
          Số câu:
          <input
            type="number"
            min={1}
            max={30}
            value={count}
            onChange={(e) => setCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
            className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>
        <button
          type="button"
          onClick={() => generate.mutate()}
          disabled={!prompt.trim() || generate.isPending}
          className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          {generate.isPending ? 'Đang tạo...' : 'Tạo'}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          Hủy
        </button>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        AI sẽ điền kết quả vào ô dán bên dưới — vẫn cần bấm &quot;Xem trước&quot; rồi kiểm tra lại
        trước khi thêm vào bài, không tự động lưu.
      </p>
    </div>
  );
}

const BULK_TEMPLATE = `Loại: Trắc nghiệm 1 đáp án
Mức độ: Thông hiểu
Nội dung: Giải phương trình $x^2-5x+6=0$
A. x = 2, x = 3
B. x = 1, x = 6
C. x = -2, x = -3
D. x = 0, x = 5
Đáp án: A
Lời giải: Theo định lý Vi-ét, phương trình có 2 nghiệm x1, x2 thỏa x1+x2=5, x1.x2=6 nên x1=2, x2=3.
---
Loại: Đúng/Sai
Mức độ: Vận dụng
Nội dung: Cho hàm số $y = x^2$. Xét tính đúng sai của các mệnh đề sau:
a) Hàm số đồng biến trên khoảng $(0;+\\infty)$ - Đúng
b) Đồ thị hàm số là một đường thẳng - Sai
Lời giải: Đây là hàm số bậc hai với hệ số a = 1 > 0 nên đồng biến trên $(0;+\\infty)$; đồ thị là parabol, không phải đường thẳng.
---
Loại: Tự luận
Mức độ: Vận dụng cao
Nội dung: Chứng minh rằng với mọi số thực $x$, ta có $x^2 + 1 \\geq 2x$.
Lời giải: Ta có $x^2 + 1 - 2x = (x-1)^2 \\geq 0$ với mọi $x$, suy ra điều phải chứng minh.`;

function BulkPasteImporter({
  attachQuestion,
  ownerScope,
}: {
  attachQuestion: (questionId: number) => Promise<unknown>;
  ownerScope?: 'system' | 'teacher';
}) {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<BulkParseResult | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [failCount, setFailCount] = useState(0);

  const questionTypes = useQuery({
    queryKey: ['lookups', 'question-types'],
    queryFn: () => apiClient.get<QuestionType[]>('/question-types'),
  });
  const difficultyLevels = useQuery({
    queryKey: ['lookups', 'difficulty-levels'],
    queryFn: () => apiClient.get<DifficultyLevel[]>('/difficulty-levels'),
  });
  const typeIdByCode = new Map((questionTypes.data ?? []).map((t) => [t.code, t.id]));
  const difficultyIdByCode = new Map((difficultyLevels.data ?? []).map((d) => [d.code, d.id]));

  function handlePreview(source?: string) {
    setParsed(parseBulkQuestions(source ?? text));
    setResultMsg(null);
    setFailCount(0);
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const content = await file.text();
    setText(content);
    handlePreview(content);
  }

  async function handleImport() {
    if (!parsed || parsed.questions.length === 0) return;
    setProgress({ done: 0, total: parsed.questions.length });
    let failures = 0;
    for (const q of parsed.questions) {
      const questionTypeId = typeIdByCode.get(q.typeCode);
      const difficultyLevelId = difficultyIdByCode.get(q.difficultyCode);
      try {
        if (!questionTypeId || !difficultyLevelId) throw new Error('missing lookup');
        const created = await apiClient.post<QuestionDetail>('/questions', {
          questionTypeId,
          difficultyLevelId,
          ...q.payload,
          ...(ownerScope ? { ownerScope } : {}),
        });
        await attachQuestion(created.id);
      } catch {
        failures += 1;
      }
      setProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
    }
    setFailCount(failures);
    setResultMsg(
      failures === 0
        ? `Đã thêm thành công ${parsed.questions.length} câu hỏi vào bài.`
        : `Đã thêm ${parsed.questions.length - failures}/${parsed.questions.length} câu hỏi (${failures} câu bị lỗi khi lưu).`,
    );
    setProgress(null);
    if (failures === 0) {
      setText('');
      setParsed(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {user?.roleCode === 'admin' && (
        <AiGenerateQuestionsBlock
          onGenerated={(generated) => {
            setText(generated);
            handlePreview(generated);
          }}
        />
      )}
      <div className="space-y-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-500 dark:border-slate-600 dark:bg-slate-800/50 dark:text-slate-400">
        <p className="font-bold text-slate-600 dark:text-slate-300">
          Mỗi câu hỏi cách nhau bởi 1 dòng ba dấu gạch ngang{' '}
          <code className="rounded bg-white px-1 py-0.5 text-slate-700 dark:bg-slate-900 dark:text-slate-300">---</code>. Dán nhiều câu
          hoặc tải file .txt lên để thêm hàng loạt.
        </p>
        <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-2 text-[11px] leading-relaxed text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
          {BULK_TEMPLATE}
        </pre>
        <p>
          Loại hợp lệ: Trắc nghiệm 1 đáp án, Trắc nghiệm nhiều đáp án, Đúng/Sai, Điền đáp số, Điền
          theo ô, Tự luận. Mức độ: Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao.
        </p>
        <button
          type="button"
          onClick={() => {
            setText(BULK_TEMPLATE);
            handlePreview(BULK_TEMPLATE);
          }}
          className="font-bold text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Dùng mẫu này để thử
        </button>
      </div>

      <div className="flex items-center gap-3">
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700">
          <Upload className="h-4 w-4" /> Tải file .txt lên
          <input type="file" accept=".txt" className="hidden" onChange={handleFile} />
        </label>
        <span className="text-xs text-slate-400">hoặc dán trực tiếp vào ô bên dưới</span>
      </div>

      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setParsed(null);
          setResultMsg(null);
        }}
        rows={12}
        placeholder="Dán danh sách câu hỏi vào đây..."
        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => handlePreview()}
          disabled={!text.trim()}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 shadow-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          Xem trước
        </button>
        {parsed && (
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
            Nhận diện được <span className="text-emerald-600 dark:text-emerald-400">{parsed.questions.length} câu hợp lệ</span>
            {parsed.errors.length > 0 && (
              <span className="text-red-600 dark:text-red-400"> · {parsed.errors.length} câu lỗi</span>
            )}
          </span>
        )}
      </div>

      {parsed && parsed.errors.length > 0 && (
        <div className="space-y-1 rounded-xl border border-red-100 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
          {parsed.errors.map((e) => (
            <p key={e.block}>
              Câu #{e.block}: {e.message}
            </p>
          ))}
        </div>
      )}

      {resultMsg && (
        <p
          className={cn(
            'text-sm font-bold',
            failCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400',
          )}
        >
          {resultMsg}
        </p>
      )}

      {parsed && parsed.questions.length > 0 && (
        <button
          type="button"
          onClick={handleImport}
          disabled={!!progress}
          className="w-fit rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:shadow-none"
        >
          {progress
            ? `Đang thêm... (${progress.done}/${progress.total})`
            : `Thêm ${parsed.questions.length} câu vào bài`}
        </button>
      )}
    </div>
  );
}

/** Split-panel question importer for assignment/exam detail pages — three ways
 * to add questions to the current pool: pick existing ones from the
 * teacher's own bank (multi-select, with a live correct-answer preview),
 * paste/upload many at once in a "---"-delimited plain-text format, or
 * compose a single new one (reuses QuestionForm's own form+preview split). */
export function QuestionImportPanel({
  excludeIds,
  attachQuestion,
  ownerScope,
}: {
  excludeIds: number[];
  attachQuestion: (questionId: number) => Promise<unknown>;
  ownerScope?: 'system' | 'teacher';
}) {
  const [mode, setMode] = useState<'bank' | 'bulk' | 'create'>('bank');

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900/40">
      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode('bank')}
          className={cn(
            'flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors',
            mode === 'bank'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400'
              : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800',
          )}
        >
          <Library className="h-[18px] w-[18px]" /> Từ ngân hàng câu hỏi
        </button>
        <button
          type="button"
          onClick={() => setMode('bulk')}
          className={cn(
            'flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors',
            mode === 'bulk'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400'
              : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800',
          )}
        >
          <Upload className="h-[18px] w-[18px]" /> Dán / tải nhiều câu
        </button>
        <button
          type="button"
          onClick={() => setMode('create')}
          className={cn(
            'flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors',
            mode === 'create'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400'
              : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800',
          )}
        >
          <PenLine className="h-[18px] w-[18px]" /> Soạn câu hỏi mới
        </button>
      </div>

      {mode === 'bank' && (
        <BankPicker excludeIds={excludeIds} attachQuestion={attachQuestion} ownerScope={ownerScope} />
      )}
      {mode === 'bulk' && (
        <BulkPasteImporter attachQuestion={attachQuestion} ownerScope={ownerScope} />
      )}
      {mode === 'create' && (
        <CreateAndAttach attachQuestion={attachQuestion} ownerScope={ownerScope} />
      )}
    </div>
  );
}
