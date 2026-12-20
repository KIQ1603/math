'use client';

import type {
  AssignmentSubmissionSummary,
  AssignmentSummary,
  ClassMember,
  SafeQuestion,
} from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ClipboardCheck,
  FileEdit,
  ListChecks,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { MathContent } from '@/components/shared/math-content';
import { QuestionImportPanel } from '@/components/shared/question-import-panel';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useSessionState } from '@/lib/use-session-state';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

const STATUS_LABEL: Record<string, string> = {
  draft: 'Nháp',
  published: 'Đang diễn ra',
  closed: 'Đã kết thúc',
};

const fieldClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm text-slate-800 outline-none transition-colors focus:border-indigo-500 focus:bg-white focus:ring-1 focus:ring-indigo-500';

function scoreColor(score: number | string | null) {
  const n = score === null ? null : Number(score);
  if (n === null) return 'text-slate-400';
  if (n >= 8) return 'text-emerald-600';
  if (n >= 5) return 'text-blue-600';
  return 'text-red-600';
}

/** Always-editable metadata form — title/deadline/duration/etc must stay
 * editable regardless of draft/published/closed status, since a teacher may
 * need to fix a typo or extend a deadline after already assigning it. */
function AssignmentSettingsCard({ assignment }: { assignment: AssignmentSummary }) {
  const assignmentId = assignment.id;
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(assignment.title);
  const [description, setDescription] = useState(assignment.description ?? '');
  const [dueDate, setDueDate] = useState(assignment.dueDate ? assignment.dueDate.slice(0, 16) : '');
  const [durationMinutes, setDurationMinutes] = useState(
    assignment.durationMinutes != null ? String(assignment.durationMinutes) : '',
  );
  const [allowLateSubmit, setAllowLateSubmit] = useState(assignment.allowLateSubmit);
  const [maxAttempts, setMaxAttempts] = useState(
    assignment.maxAttempts != null ? String(assignment.maxAttempts) : '',
  );
  const [scoreMode, setScoreMode] = useState(assignment.scoreMode);
  const [showSolution, setShowSolution] = useState(assignment.showSolution);

  const dirty =
    title !== assignment.title ||
    description !== (assignment.description ?? '') ||
    dueDate !== (assignment.dueDate ? assignment.dueDate.slice(0, 16) : '') ||
    durationMinutes !== (assignment.durationMinutes != null ? String(assignment.durationMinutes) : '') ||
    allowLateSubmit !== assignment.allowLateSubmit ||
    maxAttempts !== (assignment.maxAttempts != null ? String(assignment.maxAttempts) : '') ||
    scoreMode !== assignment.scoreMode ||
    showSolution !== assignment.showSolution;

  const saveMutation = useMutation({
    mutationFn: () =>
      apiClient.patch(`/assignments/${assignmentId}`, {
        title,
        description: description || null,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        durationMinutes: durationMinutes ? Number(durationMinutes) : null,
        allowLateSubmit,
        maxAttempts: maxAttempts ? Number(maxAttempts) : null,
        scoreMode,
        showSolution,
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.assignments.detail(assignmentId) }),
  });

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-sm font-black uppercase tracking-wider text-slate-800">
        Thông tin bài tập
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label className="text-xs font-medium text-slate-500">Tiêu đề</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={fieldClass} />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label className="text-xs font-medium text-slate-500">Mô tả</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className={fieldClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-500">Hạn nộp</label>
          <input
            type="datetime-local"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-500">Thời lượng làm bài (phút)</label>
          <input
            type="number"
            min={1}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-500">
            Số lần làm tối đa (để trống = không giới hạn)
          </label>
          <input
            type="number"
            min={1}
            value={maxAttempts}
            onChange={(e) => setMaxAttempts(e.target.value)}
            className={fieldClass}
          />
        </div>
        {maxAttempts !== '1' && (
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-slate-500">
              Cách tính điểm khi làm nhiều lần
            </label>
            <select
              value={scoreMode}
              onChange={(e) => setScoreMode(e.target.value as 'latest' | 'highest')}
              className={cn(fieldClass, 'max-w-xs')}
            >
              <option value="latest">Lấy điểm lần làm gần nhất</option>
              <option value="highest">Lấy điểm cao nhất trong các lần làm</option>
            </select>
          </div>
        )}
        <label className="flex items-center gap-2 self-end text-sm text-slate-700">
          <input
            type="checkbox"
            checked={allowLateSubmit}
            onChange={(e) => setAllowLateSubmit(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          Cho phép nộp muộn
        </label>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={showSolution}
              onChange={(e) => setShowSolution(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Công khai lời giải cho học sinh
          </label>
          <p className="text-xs text-slate-400">
            Chỉ bật sau khi hết hạn nộp để tránh học sinh nộp trước lộ đáp án cho học sinh nộp sau.
          </p>
        </div>
      </div>
      {dirty && (
        <Button
          className="mt-4"
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
        >
          {saveMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
        </Button>
      )}
    </div>
  );
}

function QuestionEditor({ assignment }: { assignment: AssignmentSummary }) {
  const assignmentId = assignment.id;
  const queryClient = useQueryClient();

  const attachedQuestions = useQuery({
    queryKey: ['assignments', assignmentId, 'questions'],
    queryFn: () => apiClient.get<SafeQuestion[]>(`/assignments/${assignmentId}/questions`),
  });
  const detachMutation = useMutation({
    mutationFn: (linkId: number) =>
      apiClient.delete(`/assignments/${assignmentId}/questions/${linkId}`),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['assignments', assignmentId, 'questions'] }),
  });
  const statusMutation = useMutation({
    mutationFn: (status: 'draft' | 'published' | 'closed') =>
      apiClient.patch(`/assignments/${assignmentId}/status`, { status }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.assignments.detail(assignmentId) }),
  });

  async function attachQuestion(questionId: number) {
    await apiClient.post(`/assignments/${assignmentId}/questions`, { questionId });
    await queryClient.invalidateQueries({ queryKey: ['assignments', assignmentId, 'questions'] });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">
            Câu hỏi trong bài tập ({attachedQuestions.data?.length ?? 0})
          </h2>
          {assignment.status === 'draft' && (
            <Button
              onClick={() => statusMutation.mutate('published')}
              disabled={statusMutation.isPending}
            >
              Giao bài tập
            </Button>
          )}
        </div>
        <div className="flex flex-col gap-2">
          {attachedQuestions.data?.map((q) => (
            <div
              key={q.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
            >
              <div className="min-w-0 flex-1 truncate text-sm text-slate-700">
                <MathContent text={q.content} />
              </div>
              <span className="shrink-0 rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                {q.questionType.name}
              </span>
              <button
                onClick={() => q.linkId && detachMutation.mutate(q.linkId)}
                aria-label="Gỡ câu hỏi"
                className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          {attachedQuestions.data?.length === 0 && (
            <p className="text-sm text-slate-400">Chưa có câu hỏi nào.</p>
          )}
        </div>
      </div>

      <QuestionImportPanel
        excludeIds={attachedQuestions.data?.map((q) => q.id) ?? []}
        attachQuestion={attachQuestion}
      />
    </div>
  );
}

export default function TeacherAssignmentResultPage() {
  const params = useParams<{ id: string }>();
  const assignmentId = Number(params.id);
  const queryClient = useQueryClient();
  const [search, setSearch] = useSessionState(`mv:filters:assignment-submissions:${assignmentId}:search`, '');
  const [statusFilter, setStatusFilter] = useSessionState(
    `mv:filters:assignment-submissions:${assignmentId}:status`,
    'all',
  );

  const assignment = useQuery({
    queryKey: queryKeys.assignments.detail(assignmentId),
    queryFn: () => apiClient.get<AssignmentSummary>(`/assignments/${assignmentId}`),
  });

  const members = useQuery({
    queryKey: [...queryKeys.classes.members(assignment.data?.classId ?? 0), 'approved'],
    queryFn: () =>
      apiClient.get<ClassMember[]>(`/classes/${assignment.data!.classId}/members?status=approved`),
    enabled: !!assignment.data,
  });

  const submissions = useQuery({
    queryKey: ['assignments', assignmentId, 'submissions'],
    queryFn: () =>
      apiClient.get<AssignmentSubmissionSummary[]>(`/assignments/${assignmentId}/submissions`),
    enabled: assignment.data?.status !== 'draft',
  });

  const closeMutation = useMutation({
    mutationFn: () => apiClient.patch(`/assignments/${assignmentId}/status`, { status: 'closed' }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.assignments.detail(assignmentId) }),
  });

  const approvedCount = members.data?.length ?? 0;
  const subs = submissions.data ?? [];
  const submittedCount = subs.length;
  const pendingCount = subs.filter((s) => s.gradedAt === null).length;
  const graded = subs.filter((s) => s.finalScore !== null);
  const avgScore = graded.length
    ? graded.reduce((sum, s) => sum + Number(s.finalScore), 0) / graded.length
    : null;

  const filtered = useMemo(() => {
    return (submissions.data ?? []).filter((s) => {
      const name = s.student?.fullName ?? s.student?.email ?? '';
      const matchesSearch = !search || name.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'pending' && s.gradedAt === null) ||
        (statusFilter === 'graded' && s.gradedAt !== null);
      return matchesSearch && matchesStatus;
    });
  }, [submissions.data, search, statusFilter]);

  if (assignment.isLoading) return <Loader />;
  if (!assignment.data) return <p className="text-sm text-red-600">Không tìm thấy bài tập.</p>;
  const data = assignment.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
        <Link
          href="/teacher/assignments"
          className="flex items-center gap-1 transition-colors hover:text-indigo-600"
        >
          <ChevronLeft className="h-3 w-3" /> Bài tập
        </Link>
        <span className="text-slate-300">/</span>
        <span className="font-bold text-slate-800">{data.title}</span>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileEdit className="h-6 w-6" />
            </div>
            <div>
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="rounded border border-indigo-100 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-600">
                  {STATUS_LABEL[data.status]}
                </span>
                {data.dueDate && (
                  <span className="flex items-center gap-1 text-xs font-medium text-slate-500">
                    <CalendarClock className="h-3.5 w-3.5" /> Hạn nộp:{' '}
                    {new Date(data.dueDate).toLocaleString('vi-VN')}
                  </span>
                )}
              </div>
              <h1 className="text-xl font-black leading-tight text-slate-800 md:text-2xl">
                {data.title}
              </h1>
              {data.description && (
                <p className="mt-1 text-sm text-slate-500">{data.description}</p>
              )}
            </div>
          </div>
          {data.status === 'published' && (
            <Button
              variant="ghost"
              onClick={() => closeMutation.mutate()}
              disabled={closeMutation.isPending}
            >
              Đóng bài tập
            </Button>
          )}
        </div>

        {data.status !== 'draft' && (
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-6 md:grid-cols-4">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-center">
              <p className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-slate-400">
                <Users className="h-3 w-3" /> Sĩ số
              </p>
              <p className="mt-1 text-xl font-black text-slate-800">{approvedCount}</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-center">
              <p className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-slate-400">
                <ListChecks className="h-3 w-3" /> Đã nộp
              </p>
              <p className="mt-1 text-xl font-black text-slate-800">
                {submittedCount}/{approvedCount}
              </p>
            </div>
            <div
              className={cn(
                'rounded-xl border p-3 text-center',
                pendingCount > 0 ? 'border-red-100 bg-red-50' : 'border-slate-100 bg-slate-50',
              )}
            >
              <p
                className={cn(
                  'flex items-center justify-center gap-1 text-[10px] font-bold uppercase',
                  pendingCount > 0 ? 'text-red-400' : 'text-slate-400',
                )}
              >
                <ClipboardCheck className="h-3 w-3" /> Cần chấm
              </p>
              <p
                className={cn(
                  'mt-1 text-xl font-black',
                  pendingCount > 0 ? 'text-red-600' : 'text-slate-800',
                )}
              >
                {pendingCount}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-center">
              <p className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-emerald-500">
                <CheckCircle2 className="h-3 w-3" /> Điểm TB
              </p>
              <p className="mt-1 text-xl font-black text-emerald-700">
                {avgScore !== null ? avgScore.toFixed(1) : '—'}
              </p>
            </div>
          </div>
        )}
      </div>

      <AssignmentSettingsCard assignment={data} />
      <QuestionEditor assignment={data} />

      {data.status !== 'draft' && (
        <>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1 rounded-2xl border border-slate-200 bg-white shadow-sm">
              <Search className="absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm kiếm học sinh..."
                className="w-full rounded-2xl border-none bg-transparent py-2.5 pl-10 pr-4 text-sm font-medium outline-none focus:ring-0"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm outline-none"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="pending">Chờ chấm</option>
              <option value="graded">Đã chấm</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 md:text-xs">
                    <th className="p-4 font-bold">#</th>
                    <th className="p-4 font-bold">Học sinh</th>
                    <th className="p-4 font-bold">Thời gian nộp</th>
                    <th className="p-4 font-bold">Trạng thái</th>
                    <th className="p-4 text-center font-bold">Điểm</th>
                    <th className="p-4 text-right font-bold">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-sm text-slate-400">
                        {subs.length === 0
                          ? 'Chưa có học sinh nộp bài.'
                          : 'Không tìm thấy bài nộp.'}
                      </td>
                    </tr>
                  )}
                  {filtered.map((s, i) => {
                    const isPending = s.gradedAt === null;
                    return (
                      <tr key={s.id} className="transition-colors hover:bg-slate-50/50">
                        <td className="p-4 text-slate-400">{i + 1}</td>
                        <td className="p-4">
                          <p className="font-bold text-slate-800">
                            {s.student?.fullName ?? s.student?.email ?? `HS #${s.studentId}`}
                          </p>
                          <p className="text-xs text-slate-500">{s.student?.email}</p>
                        </td>
                        <td className="p-4 text-slate-600">
                          {s.submittedAt ? new Date(s.submittedAt).toLocaleString('vi-VN') : '—'}
                          {s.isLate && (
                            <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-600">
                              Muộn
                            </span>
                          )}
                        </td>
                        <td className="p-4">
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-1 text-[10px] font-bold uppercase',
                              isPending
                                ? 'bg-amber-50 text-amber-600'
                                : 'bg-emerald-50 text-emerald-600',
                            )}
                          >
                            {isPending ? 'Chờ chấm' : 'Đã chấm'}
                          </span>
                        </td>
                        <td className={cn('p-4 text-center font-black', scoreColor(s.finalScore))}>
                          {s.finalScore !== null ? Number(s.finalScore).toFixed(1) : '—'}
                        </td>
                        <td className="p-4 text-right">
                          <Link
                            href={`/teacher/assignments/${assignmentId}/grade/${s.id}`}
                            className={cn(
                              'inline-flex rounded-lg px-4 py-2 text-xs font-bold transition-colors',
                              isPending
                                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                            )}
                          >
                            {isPending ? 'Chấm bài' : 'Xem bài'}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
