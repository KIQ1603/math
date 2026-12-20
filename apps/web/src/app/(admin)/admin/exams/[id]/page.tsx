'use client';

import type { ExamSummary, SafeQuestion } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Shuffle, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { AdminBadge, AdminButton, AdminCard, AdminInput } from '@/components/shared/admin-ui';
import { MathContent } from '@/components/shared/math-content';
import { QuestionImportPanel } from '@/components/shared/question-import-panel';
import { ApiError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

const STATUS_STYLE: Record<string, string> = {
  draft: 'muted',
  published: 'success',
  closed: 'muted',
};
const STATUS_LABEL: Record<string, string> = {
  draft: 'Nháp',
  published: 'Đã công bố',
  closed: 'Đã đóng',
};

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 py-1.5 text-sm text-slate-700 dark:text-slate-200">
      {label}
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600')}
      >
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
      </button>
    </label>
  );
}

function ExamSettingsCard({ examId, exam }: { examId: number; exam: ExamSummary }) {
  const queryClient = useQueryClient();
  const [isRandom, setIsRandom] = useState(exam.isRandom);
  const [randomQuestionCount, setRandomQuestionCount] = useState(
    exam.randomQuestionCount != null ? String(exam.randomQuestionCount) : '',
  );
  const [shuffleQuestions, setShuffleQuestions] = useState(exam.shuffleQuestions);
  const [shuffleOptions, setShuffleOptions] = useState(exam.shuffleOptions);
  const [showResultImmediately, setShowResultImmediately] = useState(exam.showResultImmediately);
  const [maxAttempts, setMaxAttempts] = useState(exam.maxAttempts != null ? String(exam.maxAttempts) : '');
  const [scoreMode, setScoreMode] = useState(exam.scoreMode);
  const [showSolution, setShowSolution] = useState(exam.showSolution);
  const [isPremium, setIsPremium] = useState(exam.isPremium);

  const dirty =
    isRandom !== exam.isRandom ||
    (isRandom ? randomQuestionCount !== String(exam.randomQuestionCount ?? '') : false) ||
    shuffleQuestions !== exam.shuffleQuestions ||
    shuffleOptions !== exam.shuffleOptions ||
    showResultImmediately !== exam.showResultImmediately ||
    maxAttempts !== (exam.maxAttempts != null ? String(exam.maxAttempts) : '') ||
    scoreMode !== exam.scoreMode ||
    showSolution !== exam.showSolution ||
    isPremium !== exam.isPremium;

  const saveMutation = useMutation({
    mutationFn: () =>
      apiClient.patch(`/exams/${examId}`, {
        isRandom,
        randomQuestionCount: isRandom && randomQuestionCount ? Number(randomQuestionCount) : null,
        shuffleQuestions,
        shuffleOptions,
        showResultImmediately,
        maxAttempts: maxAttempts ? Number(maxAttempts) : null,
        scoreMode,
        showSolution,
        isPremium,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.exams.detail(examId) }),
  });

  return (
    <AdminCard className="p-5">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white">
        <Shuffle className="h-[18px] w-[18px] text-indigo-600 dark:text-indigo-400" /> Cách chọn câu hỏi & Tùy chọn
      </h2>
      <ToggleRow label="Bốc ngẫu nhiên cho mỗi học sinh" checked={isRandom} onChange={setIsRandom} />
      {isRandom && (
        <div className="my-2 flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Số câu mỗi học sinh (để trống = dùng cả pool)
          </label>
          <AdminInput
            type="number"
            min={1}
            value={randomQuestionCount}
            onChange={(e) => setRandomQuestionCount(e.target.value)}
            className="max-w-xs"
          />
        </div>
      )}
      <div className="border-t border-slate-100 dark:border-slate-700" />
      <ToggleRow label="Đảo thứ tự câu hỏi" checked={shuffleQuestions} onChange={setShuffleQuestions} />
      <ToggleRow label="Đảo thứ tự đáp án" checked={shuffleOptions} onChange={setShuffleOptions} />
      <ToggleRow label="Công bố kết quả ngay" checked={showResultImmediately} onChange={setShowResultImmediately} />
      <ToggleRow label="Công khai lời giải" checked={showSolution} onChange={setShowSolution} />
      <p className="-mt-1 mb-1 text-[11px] text-slate-400 dark:text-slate-500">
        Chỉ bật sau khi hết hạn để tránh học sinh làm trước lộ lời giải cho học sinh làm sau.
      </p>
      <div className="my-2 flex flex-col gap-1.5">
        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Số lần làm tối đa (để trống = không giới hạn)
        </label>
        <AdminInput
          type="number"
          min={1}
          value={maxAttempts}
          onChange={(e) => setMaxAttempts(e.target.value)}
          className="max-w-xs"
        />
      </div>
      {maxAttempts !== '1' && (
        <div className="my-2 flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Cách tính điểm khi làm nhiều lần
          </label>
          <select
            value={scoreMode}
            onChange={(e) => setScoreMode(e.target.value as 'latest' | 'highest')}
            className="max-w-xs rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="latest">Lấy điểm lần làm gần nhất</option>
            <option value="highest">Lấy điểm cao nhất trong các lần làm</option>
          </select>
        </div>
      )}
      <div className="border-t border-slate-100 dark:border-slate-700" />
      <ToggleRow label="Đề Premium (yêu cầu gói thành viên)" checked={isPremium} onChange={setIsPremium} />
      {dirty && (
        <AdminButton size="sm" className="mt-3" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
          Lưu
        </AdminButton>
      )}
    </AdminCard>
  );
}

function PoolManager({ examId }: { examId: number }) {
  const queryClient = useQueryClient();
  const pool = useQuery({
    queryKey: ['exams', examId, 'pool'],
    queryFn: () => apiClient.get<SafeQuestion[]>(`/exams/${examId}/pool`),
  });
  const detachMutation = useMutation({
    mutationFn: (linkId: number) => apiClient.delete(`/exams/${examId}/pool/${linkId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exams', examId, 'pool'] }),
  });

  async function attachQuestion(questionId: number) {
    await apiClient.post(`/exams/${examId}/pool`, { questionId });
    await queryClient.invalidateQueries({ queryKey: ['exams', examId, 'pool'] });
  }

  return (
    <div className="flex flex-col gap-6">
      <AdminCard className="p-5">
        <h2 className="mb-4 text-sm font-bold text-slate-800 dark:text-white">
          Danh sách câu hỏi ({pool.data?.length ?? 0})
        </h2>
        <div className="flex flex-col gap-2">
          {pool.data?.map((q) => (
            <div key={q.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
              <span className="min-w-0 flex-1 truncate text-sm text-slate-700 dark:text-slate-200">
                <MathContent text={q.content} />
              </span>
              <span className="shrink-0 rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                {q.questionType.name}
              </span>
              <button onClick={() => q.linkId && detachMutation.mutate(q.linkId)} className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          {pool.data?.length === 0 && <p className="text-sm text-slate-400">Chưa có câu hỏi nào.</p>}
        </div>
      </AdminCard>

      {/* ownerScope="system" — pool chỉ được kéo từ ngân hàng câu hỏi hệ thống,
          không bao giờ lẫn câu hỏi riêng của một giáo viên cụ thể vào đây. */}
      <QuestionImportPanel
        excludeIds={pool.data?.map((q) => q.id) ?? []}
        attachQuestion={attachQuestion}
        ownerScope="system"
      />
    </div>
  );
}

export default function AdminExamManagePage() {
  const params = useParams<{ id: string }>();
  const examId = Number(params.id);
  const queryClient = useQueryClient();
  const [publishError, setPublishError] = useState<string | null>(null);

  const exam = useQuery({
    queryKey: queryKeys.exams.detail(examId),
    queryFn: () => apiClient.get<ExamSummary>(`/exams/${examId}`),
  });

  const statusMutation = useMutation({
    mutationFn: (status: 'draft' | 'published' | 'closed') => apiClient.patch(`/exams/${examId}/status`, { status }),
    onSuccess: () => {
      setPublishError(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.exams.detail(examId) });
    },
    onError: (err) => setPublishError(err instanceof ApiError ? err.message : 'Không công bố được đề'),
  });

  if (exam.isLoading) return <Loader />;
  if (!exam.data) return <p className="text-sm text-red-600">Không tìm thấy đề thi.</p>;
  const data = exam.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
        <Link href="/admin/exams" className="flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
          <ChevronLeft className="h-3 w-3" /> Kho đề thi hệ thống
        </Link>
        <span className="text-slate-300 dark:text-slate-600">/</span>
        <span className="font-bold text-slate-800 dark:text-white">{data.title}</span>
      </div>

      <AdminCard className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div>
          <AdminBadge variant={STATUS_STYLE[data.status] as 'muted' | 'success'} className="mb-2">
            {STATUS_LABEL[data.status]}
          </AdminBadge>
          <h1 className="text-xl font-bold text-slate-800 dark:text-white">{data.title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {data.status === 'draft' && (
            <AdminButton onClick={() => statusMutation.mutate('published')} disabled={statusMutation.isPending}>
              Công bố đề thi hệ thống
            </AdminButton>
          )}
          {data.status === 'published' && (
            <AdminButton variant="outline" onClick={() => statusMutation.mutate('closed')} disabled={statusMutation.isPending}>
              Đóng đề
            </AdminButton>
          )}
          {data.status === 'closed' && (
            <AdminButton variant="outline" onClick={() => statusMutation.mutate('published')} disabled={statusMutation.isPending}>
              Mở lại
            </AdminButton>
          )}
        </div>
      </AdminCard>
      {publishError && <p className="text-sm text-red-600">{publishError}</p>}

      <ExamSettingsCard examId={examId} exam={data} />
      <PoolManager examId={examId} />
    </div>
  );
}
