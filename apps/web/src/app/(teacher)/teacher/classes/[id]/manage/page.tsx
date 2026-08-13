'use client';

import type {
  AssignmentSubmissionSummary,
  AssignmentSummary,
  ClassAnnouncement,
  ClassMember,
  ClassOverviewEntry,
  ClassSummary,
} from '@mathverse/shared-types';
import type { UseMutationResult } from '@tanstack/react-query';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ClipboardList,
  Copy,
  FileEdit,
  Megaphone,
  MessageCircle,
  Search,
  Settings,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ClassChatPanel } from '@/components/shared/class-chat-panel';
import { CreateAssignmentDialog } from '@/components/shared/create-assignment-dialog';
import { Textarea } from '@/components/ui/textarea';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useSessionState } from '@/lib/use-session-state';
import { cn } from '@/lib/utils';

const STATUS_LABEL: Record<string, string> = {
  draft: 'Nháp',
  published: 'Đang diễn ra',
  closed: 'Đã kết thúc',
};

const SCORE_BUCKETS = [
  { label: '<4', min: 0, max: 4, color: 'bg-red-400 hover:bg-red-500' },
  { label: '4-5', min: 4, max: 5, color: 'bg-orange-400 hover:bg-orange-500' },
  { label: '5-7', min: 5, max: 7, color: 'bg-blue-400 hover:bg-blue-500' },
  { label: '7-9', min: 7, max: 9, color: 'bg-indigo-500 hover:bg-indigo-600' },
  { label: '9-10', min: 9, max: 10.001, color: 'bg-emerald-400 hover:bg-emerald-500' },
];

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

function StatsTab({ classId }: { classId: number }) {
  const overview = useQuery({
    queryKey: queryKeys.statistics.class(classId),
    queryFn: () => apiClient.get<ClassOverviewEntry[]>(`/statistics/classes/${classId}`),
  });

  const entries = overview.data ?? [];
  const scored = entries.filter((e) => e.averageExamScore !== null);
  const avgScore = scored.length
    ? scored.reduce((sum, e) => sum + (e.averageExamScore ?? 0), 0) / scored.length
    : null;
  const avgLessonProgress = entries.length
    ? entries.reduce((sum, e) => sum + e.lessonCompletionPercent, 0) / entries.length
    : 0;
  const excellentCount = scored.filter((e) => (e.averageExamScore ?? 0) > 8).length;
  const atRiskCount = scored.filter((e) => (e.averageExamScore ?? 0) < 5).length;

  const buckets = SCORE_BUCKETS.map((b) => ({
    ...b,
    count: scored.filter(
      (e) => (e.averageExamScore ?? 0) >= b.min && (e.averageExamScore ?? 0) < b.max,
    ).length,
  }));
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));

  if (overview.isLoading) return <p className="text-sm text-slate-400">Đang tải...</p>;

  return (
    <div className="animate-[fadeIn_0.3s_ease-in-out] space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
            Điểm trung bình
          </p>
          <h3 className="text-3xl font-black text-emerald-600">
            {avgScore !== null ? avgScore.toFixed(1) : '—'}
          </h3>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
            Tiến độ chương trình
          </p>
          <h3 className="text-3xl font-black text-indigo-600">{Math.round(avgLessonProgress)}%</h3>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
            Học sinh xuất sắc
          </p>
          <div className="flex items-end gap-2">
            <h3 className="text-3xl font-black text-amber-500">{excellentCount}</h3>
            <span className="mb-1 text-sm font-medium text-slate-400">HS (Điểm &gt; 8)</span>
          </div>
        </div>
        <div className="rounded-2xl border border-l-4 border-slate-200 border-l-red-400 bg-white p-5 shadow-sm">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
            Cần hỗ trợ
          </p>
          <div className="flex items-end gap-2">
            <h3 className="text-3xl font-black text-red-500">{atRiskCount}</h3>
            <span className="mb-1 text-sm font-medium text-slate-400">HS (Điểm &lt; 5)</span>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="mb-6 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-800">
          <TrendingUp className="h-[18px] w-[18px] text-indigo-500" /> Phổ điểm trung bình đề thi
        </h3>
        {scored.length === 0 ? (
          <p className="text-sm text-slate-400">Chưa có học sinh nào có điểm đề thi.</p>
        ) : (
          <div className="flex h-48 w-full gap-2 px-2">
            {buckets.map((b) => (
              <div key={b.label} className="group flex flex-1 flex-col items-center justify-end">
                <span className="mb-2 text-[10px] font-bold text-slate-400 opacity-0 transition-opacity group-hover:opacity-100">
                  {b.count} HS
                </span>
                <div
                  className={cn(
                    'w-full max-w-[40px] cursor-pointer rounded-t-md transition-colors',
                    b.color,
                  )}
                  style={{ height: `${Math.max(4, (b.count / maxCount) * 100)}%` }}
                />
                <span className="mt-2 text-xs font-bold text-slate-600">{b.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StudentsTab({
  classId,
  members,
  decideMutation,
}: {
  classId: number;
  members: ClassMember[];
  decideMutation: UseMutationResult<
    unknown,
    Error,
    { memberId: number; status: 'approved' | 'rejected' }
  >;
}) {
  const [search, setSearch] = useState('');
  const overview = useQuery({
    queryKey: queryKeys.statistics.class(classId),
    queryFn: () => apiClient.get<ClassOverviewEntry[]>(`/statistics/classes/${classId}`),
  });
  const overviewByStudent = new Map((overview.data ?? []).map((e) => [e.student.id, e]));

  const pending = members.filter((m) => m.status === 'pending');
  const approved = members.filter((m) => m.status === 'approved');
  const filtered = approved.filter((m) => {
    const name = m.student?.fullName ?? m.student?.email ?? '';
    return !search || name.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="animate-[fadeIn_0.3s_ease-in-out] space-y-4">
      {pending.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-800">
            <Users className="h-[18px] w-[18px]" /> Yêu cầu tham gia ({pending.length})
          </h3>
          <div className="flex flex-col gap-2">
            {pending.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl border border-amber-100 bg-white p-3"
              >
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    {m.student?.fullName ?? m.student?.email}
                  </p>
                  <p className="text-xs text-slate-500">{m.student?.email}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => decideMutation.mutate({ memberId: m.id, status: 'approved' })}
                    disabled={decideMutation.isPending}
                  >
                    <Check className="h-4 w-4" /> Duyệt
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => decideMutation.mutate({ memberId: m.id, status: 'rejected' })}
                    disabled={decideMutation.isPending}
                  >
                    <X className="h-4 w-4" /> Từ chối
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col justify-between gap-3 sm:flex-row">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm tên học sinh, email..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm font-medium shadow-sm transition-all focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 md:text-xs">
                <th className="p-4 font-bold">Học sinh</th>
                <th className="p-4 text-center font-bold">Điểm TB</th>
                <th className="p-4 font-bold">Tiến độ bài học</th>
                <th className="p-4 font-bold">Cảnh báo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-sm text-slate-400">
                    {approved.length === 0
                      ? 'Lớp chưa có học sinh nào.'
                      : 'Không tìm thấy học sinh.'}
                  </td>
                </tr>
              )}
              {filtered.map((m) => {
                const name = m.student?.fullName ?? m.student?.email ?? 'Học sinh';
                const entry = m.student ? overviewByStudent.get(m.student.id) : undefined;
                const score = entry?.averageExamScore ?? null;
                const progress = entry?.lessonCompletionPercent ?? 0;
                return (
                  <tr key={m.id} className="group transition-colors hover:bg-slate-50/50">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-indigo-50 text-xs font-bold text-indigo-700">
                          {initials(name)}
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 transition-colors group-hover:text-indigo-600">
                            {name}
                          </p>
                          <p className="text-xs text-slate-500">{m.student?.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-center">
                      <span
                        className={cn(
                          'inline-flex h-8 w-8 items-center justify-center rounded-lg font-bold',
                          score === null
                            ? 'bg-slate-100 text-slate-400'
                            : score < 5
                              ? 'bg-red-100 text-red-700'
                              : 'bg-emerald-100 text-emerald-700',
                        )}
                      >
                        {score !== null ? score.toFixed(1) : '—'}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="w-full max-w-[150px]">
                        <div className="mb-1 flex items-center justify-between text-[10px] font-bold text-slate-500">
                          <span>Hoàn thành {Math.round(progress)}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100">
                          <div
                            className={cn(
                              'h-1.5 rounded-full',
                              progress >= 70
                                ? 'bg-emerald-500'
                                : progress >= 40
                                  ? 'bg-amber-400'
                                  : 'bg-red-400',
                            )}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      {score !== null && score < 5 ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-red-100 bg-red-50 px-2 py-1 text-[10px] font-bold text-red-600">
                          <AlertTriangle className="h-3 w-3" /> Điểm dưới trung bình
                        </span>
                      ) : score === null ? (
                        <span className="text-xs italic text-slate-400">Chưa có điểm</span>
                      ) : (
                        <span className="text-xs italic text-slate-400">Không có</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function AssignmentRow({
  assignment,
  approvedCount,
}: {
  assignment: AssignmentSummary;
  approvedCount: number;
}) {
  const submissions = useQuery({
    queryKey: ['assignments', assignment.id, 'submissions'],
    queryFn: () =>
      apiClient.get<AssignmentSubmissionSummary[]>(`/assignments/${assignment.id}/submissions`),
  });
  const submitted = submissions.data?.length ?? 0;
  const pendingGrading = submissions.data?.filter((s) => s.gradedAt === null).length ?? 0;
  const needsGrading = pendingGrading > 0;

  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-4 rounded-2xl border bg-white p-5 transition-all hover:shadow-md sm:flex-row sm:items-center',
        needsGrading ? 'border-2 border-red-200' : 'border-slate-200 hover:border-indigo-300',
      )}
    >
      <div className="flex items-start gap-4 md:items-center">
        <div
          className={cn(
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl',
            needsGrading ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-600',
          )}
        >
          {needsGrading ? <FileEdit className="h-6 w-6" /> : <ClipboardList className="h-6 w-6" />}
        </div>
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'rounded border px-2 py-0.5 text-[10px] font-bold uppercase',
                needsGrading
                  ? 'border-red-100 bg-red-50 text-red-600'
                  : 'border-blue-100 bg-blue-50 text-blue-600',
              )}
            >
              {STATUS_LABEL[assignment.status]}
            </span>
            {assignment.dueDate && (
              <span className="text-xs font-medium text-slate-500">
                Hạn chót: {new Date(assignment.dueDate).toLocaleDateString('vi-VN')}
              </span>
            )}
          </div>
          <h3 className="text-base font-bold leading-tight text-slate-800">{assignment.title}</h3>
        </div>
      </div>

      <div className="flex w-full flex-col gap-3 border-t border-slate-100 pt-3 sm:w-auto sm:items-end sm:border-t-0 sm:pt-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-600">
            Đã nộp: {submitted}/{approvedCount}
          </span>
          {needsGrading && (
            <>
              <div className="h-3 w-px bg-slate-300" />
              <span className="animate-pulse text-xs font-bold text-red-600">
                {pendingGrading} chờ chấm
              </span>
            </>
          )}
        </div>
        <Link
          href={`/teacher/assignments/${assignment.id}`}
          className={cn(
            'flex w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-6 py-2.5 text-center text-sm font-bold transition-colors sm:w-auto',
            needsGrading
              ? 'bg-red-500 text-white shadow-lg shadow-red-200 hover:bg-red-600'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
          )}
        >
          {needsGrading ? 'Chấm bài ngay' : 'Xem báo cáo'}
        </Link>
      </div>
    </div>
  );
}

function AssignmentsTab({ classId, approvedCount }: { classId: number; approvedCount: number }) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useSessionState(
    `mv:filters:class-assignments:${classId}:status`,
    'all',
  );
  const assignments = useQuery({
    queryKey: queryKeys.assignments.list(classId),
    queryFn: () => apiClient.get<AssignmentSummary[]>(`/assignments?classId=${classId}`),
  });

  const filtered = (assignments.data ?? []).filter(
    (a) => statusFilter === 'all' || a.status === statusFilter,
  );

  return (
    <div className="animate-[fadeIn_0.3s_ease-in-out] space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm outline-none transition-colors hover:bg-slate-50 sm:w-auto"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="draft">Nháp</option>
          <option value="published">Đang diễn ra</option>
          <option value="closed">Đã kết thúc</option>
        </select>
        <CreateAssignmentDialog
          classId={classId}
          triggerLabel="Giao bài mới"
          onCreated={() =>
            queryClient.invalidateQueries({ queryKey: queryKeys.assignments.list(classId) })
          }
        />
      </div>

      {assignments.isLoading && <p className="text-sm text-slate-400">Đang tải...</p>}
      {filtered.length === 0 && !assignments.isLoading && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
          Chưa có bài tập nào.
        </p>
      )}
      <div className="space-y-4">
        {filtered.map((a) => (
          <AssignmentRow key={a.id} assignment={a} approvedCount={approvedCount} />
        ))}
      </div>
    </div>
  );
}

function AnnouncementsTab({ classId }: { classId: number }) {
  const queryClient = useQueryClient();
  const announcements = useQuery({
    queryKey: queryKeys.classes.announcements(classId),
    queryFn: () => apiClient.get<ClassAnnouncement[]>(`/classes/${classId}/announcements`),
  });

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const postMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/classes/${classId}/announcements`, { title: title || undefined, content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.classes.announcements(classId) });
      setTitle('');
      setContent('');
    },
  });

  return (
    <div className="animate-[fadeIn_0.3s_ease-in-out] space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          postMutation.mutate();
        }}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Megaphone className="h-[18px] w-[18px] text-indigo-600" /> Đăng thông báo mới
        </h3>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Tiêu đề (không bắt buộc)"
          className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
        />
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Nội dung thông báo..."
          required
        />
        <Button type="submit" className="self-end" disabled={postMutation.isPending}>
          {postMutation.isPending ? 'Đang đăng...' : 'Đăng thông báo'}
        </Button>
      </form>

      <div className="flex flex-col gap-3">
        {announcements.data?.length === 0 && (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
            Chưa có thông báo nào.
          </p>
        )}
        {announcements.data?.map((a) => (
          <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {a.title && <div className="font-bold text-slate-800">{a.title}</div>}
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{a.content}</p>
            <p className="mt-2 text-[11px] font-medium text-slate-400">
              {new Date(a.createdAt).toLocaleString('vi-VN')}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TeacherClassManagePage() {
  const params = useParams<{ id: string }>();
  const classId = Number(params.id);
  const queryClient = useQueryClient();
  const [tab, setTab] = useSessionState<
    'stats' | 'students' | 'assignments' | 'announcements' | 'chat'
  >(`mv:filters:class-manage:${classId}:tab`, 'stats');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const klass = useQuery({
    queryKey: queryKeys.classes.detail(classId),
    queryFn: () => apiClient.get<ClassSummary>(`/classes/${classId}`),
  });
  const members = useQuery({
    queryKey: queryKeys.classes.members(classId),
    queryFn: () => apiClient.get<ClassMember[]>(`/classes/${classId}/members`),
  });

  const decideMutation = useMutation({
    mutationFn: ({ memberId, status }: { memberId: number; status: 'approved' | 'rejected' }) =>
      apiClient.patch(`/classes/${classId}/members/${memberId}`, { status }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.classes.members(classId) }),
  });

  const toggleOpenMutation = useMutation({
    mutationFn: (isOpen: boolean) => apiClient.patch(`/classes/${classId}`, { isOpen }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.classes.detail(classId) });
      setSettingsOpen(false);
    },
  });

  const pendingCount = useMemo(
    () => members.data?.filter((m) => m.status === 'pending').length ?? 0,
    [members.data],
  );
  const approvedCount = useMemo(
    () => members.data?.filter((m) => m.status === 'approved').length ?? 0,
    [members.data],
  );

  const assignmentsForBadge = useQuery({
    queryKey: queryKeys.assignments.list(classId),
    queryFn: () => apiClient.get<AssignmentSummary[]>(`/assignments?classId=${classId}`),
  });
  const assignmentPendingQueries = useQueries({
    queries: (assignmentsForBadge.data ?? []).map((a) => ({
      queryKey: ['assignments', a.id, 'submissions'],
      queryFn: () =>
        apiClient.get<AssignmentSubmissionSummary[]>(`/assignments/${a.id}/submissions`),
    })),
  });
  const totalPendingGrading = assignmentPendingQueries.reduce(
    (sum, q) => sum + (q.data?.filter((s) => s.gradedAt === null).length ?? 0),
    0,
  );

  if (klass.isLoading) return <p className="text-sm text-slate-400">Đang tải...</p>;
  if (!klass.data) return <p className="text-sm text-red-600">Không tìm thấy lớp học.</p>;
  const data = klass.data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
        <Link
          href="/teacher/classes"
          className="flex items-center gap-1 transition-colors hover:text-indigo-600"
        >
          <ChevronLeft className="h-3 w-3" /> Quản lý lớp
        </Link>
        <span className="text-slate-300">/</span>
        <span className="font-bold text-slate-800">{data.name}</span>
      </div>

      <div className="relative flex flex-col items-start justify-between gap-6 overflow-hidden rounded-3xl bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-700 p-6 text-white shadow-xl shadow-indigo-900/10 md:flex-row md:items-center md:p-8">
        <div className="relative z-10 flex items-center gap-5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl font-black text-indigo-700 shadow-lg md:h-20 md:w-20 md:text-3xl">
            {data.classCode.slice(0, 4)}
          </div>
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'rounded border px-2 py-0.5 text-[10px] font-bold uppercase',
                  data.isOpen
                    ? 'border-indigo-500/30 bg-indigo-900/50 text-indigo-100'
                    : 'border-white/20 bg-black/20 text-slate-200',
                )}
              >
                {data.isOpen ? 'Đang hoạt động' : 'Đã đóng'}
              </span>
              <span className="text-xs font-medium text-indigo-200">Mã: {data.classCode}</span>
            </div>
            <h1 className="text-2xl font-black leading-tight tracking-tight md:text-3xl">
              {data.name}
            </h1>
            {data.description && <p className="mt-1 text-sm text-indigo-100">{data.description}</p>}
          </div>
        </div>

        <div className="relative z-10 flex w-full gap-3 md:w-auto">
          <button
            onClick={() => {
              navigator.clipboard.writeText(data.classCode);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-bold text-white backdrop-blur-md transition-colors hover:bg-white/20 md:flex-none"
          >
            <Copy className="h-4 w-4" /> {copied ? 'Đã sao chép!' : 'Sao chép mã lớp'}
          </button>
          <div className="relative">
            <button
              onClick={() => setSettingsOpen((v) => !v)}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-bold text-white backdrop-blur-md transition-colors hover:bg-white/20"
            >
              <Settings className="h-4 w-4" /> Cài đặt lớp
            </button>
            {settingsOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setSettingsOpen(false)} />
                <div className="absolute right-0 top-11 z-20 w-52 rounded-xl border border-slate-200 bg-white p-1 text-slate-700 shadow-lg">
                  <button
                    onClick={() => toggleOpenMutation.mutate(!data.isOpen)}
                    disabled={toggleOpenMutation.isPending}
                    className="w-full rounded-lg px-3 py-2 text-left text-xs font-bold hover:bg-slate-50"
                  >
                    {data.isOpen ? 'Đóng lớp học' : 'Mở lại lớp học'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="border-b border-slate-200">
        <nav className="hide-scrollbar -mb-px flex gap-6 overflow-x-auto">
          <button
            onClick={() => setTab('stats')}
            className={cn(
              'flex items-center gap-2 whitespace-nowrap border-b-2 px-1 py-3 text-sm font-bold transition-colors',
              tab === 'stats'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800',
            )}
          >
            <TrendingUp className="h-[18px] w-[18px]" /> Thống kê
          </button>
          <button
            onClick={() => setTab('students')}
            className={cn(
              'flex items-center gap-2 whitespace-nowrap border-b-2 px-1 py-3 text-sm font-medium transition-colors',
              tab === 'students'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800',
            )}
          >
            <Users className="h-[18px] w-[18px]" /> Học sinh
            <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
              {approvedCount}
            </span>
            {pendingCount > 0 && (
              <span className="ml-0.5 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-600">
                {pendingCount} chờ duyệt
              </span>
            )}
          </button>
          <button
            onClick={() => setTab('assignments')}
            className={cn(
              'flex items-center gap-2 whitespace-nowrap border-b-2 px-1 py-3 text-sm font-medium transition-colors',
              tab === 'assignments'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800',
            )}
          >
            <ClipboardList className="h-[18px] w-[18px]" /> Bài tập
            {totalPendingGrading > 0 && (
              <span className="ml-1 rounded-full border border-red-100 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600">
                {totalPendingGrading} chờ chấm
              </span>
            )}
          </button>
          <button
            onClick={() => setTab('announcements')}
            className={cn(
              'flex items-center gap-2 whitespace-nowrap border-b-2 px-1 py-3 text-sm font-medium transition-colors',
              tab === 'announcements'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800',
            )}
          >
            <Megaphone className="h-[18px] w-[18px]" /> Thông báo
          </button>
          <button
            onClick={() => setTab('chat')}
            className={cn(
              'flex items-center gap-2 whitespace-nowrap border-b-2 px-1 py-3 text-sm font-medium transition-colors',
              tab === 'chat'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800',
            )}
          >
            <MessageCircle className="h-[18px] w-[18px]" /> Chat lớp
          </button>
        </nav>
      </div>

      {tab === 'stats' && <StatsTab classId={classId} />}
      {tab === 'students' && (
        <StudentsTab
          classId={classId}
          members={members.data ?? []}
          decideMutation={decideMutation}
        />
      )}
      {tab === 'assignments' && <AssignmentsTab classId={classId} approvedCount={approvedCount} />}
      {tab === 'announcements' && <AnnouncementsTab classId={classId} />}
      {tab === 'chat' && <ClassChatPanel classId={classId} canModerate compact />}
    </div>
  );
}
