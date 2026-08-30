'use client';

import type {
  AssignmentSummary,
  ClassSummary,
  ExamSummary,
  HistoryItem,
  StatisticsBundle,
} from '@mathverse/shared-types';
import { useMutation, useQueries, useQuery } from '@tanstack/react-query';
import {
  AlarmClock,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  History,
  Hourglass,
  ListChecks,
  QrCode,
  Search,
  ShieldAlert,
  Timer,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useTakeFlow } from '@/lib/take-flow-context';
import { cn } from '@/lib/utils';

function ExamCodeModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const lookupMutation = useMutation({
    mutationFn: () => apiClient.get<{ examId: number }>(`/exams/by-code/${code.trim()}`),
    onSuccess: (data) => {
      setOpen(false);
      setCode('');
      router.push(`/student/exams/${data.examId}`);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không tìm thấy mã đề này'),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setCode('');
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-bold text-white shadow-lg transition-colors hover:bg-ink/85 dark:text-bg md:w-auto md:py-3">
          <QrCode className="h-5 w-5" /> Nhập mã đề thi
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nhập mã đề thi</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            lookupMutation.mutate();
          }}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-muted">
              Mã đề in trên bài thi của bạn (6 chữ số)
            </label>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="VD: 123456"
              autoFocus
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" disabled={!code.trim() || lookupMutation.isPending}>
            {lookupMutation.isPending ? 'Đang tìm...' : 'Tìm đề thi'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type TabKey = 'assigned' | 'library' | 'score-history';

const TABS: { key: TabKey; label: string; icon: typeof ClipboardList }[] = [
  { key: 'assigned', label: 'Đề được giao', icon: CalendarClock },
  { key: 'library', label: 'Kho đề tự luyện', icon: Users },
  { key: 'score-history', label: 'Lịch sử điểm', icon: Hourglass },
];

interface AssignedTask {
  kind: 'exam' | 'assignment';
  id: number;
  title: string;
  description: string | null;
  className: string;
  dueOrClose: string | null;
  isClosed: boolean;
  dueSoon: boolean;
  durationMinutes?: number | null;
  questionCount?: number | null;
  maxAttempts: number | null;
}

// ── Assigned tab ────────────────────────────────────────────────────────────

function StatRow({
  icon: Icon,
  label,
  value,
  danger,
}: {
  icon: typeof Timer;
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div className="flex items-center justify-between border-t border-line pt-2.5 text-[11px] md:pt-3 md:text-sm">
      <span className="flex items-center gap-1.5 text-muted">
        <Icon className="h-4 w-4" /> {label}
      </span>
      <span className={cn('font-bold', danger ? 'text-red-600' : 'text-ink')}>{value}</span>
    </div>
  );
}

function AssignedCard({ task, attemptsUsed }: { task: AssignedTask; attemptsUsed: number | null }) {
  const { openExam, openAssignment } = useTakeFlow();
  const open = () => (task.kind === 'exam' ? openExam(task.id) : openAssignment(task.id));
  const attemptsLabel =
    attemptsUsed === null
      ? null
      : task.maxAttempts == null
        ? `Đã làm ${attemptsUsed} lần (không giới hạn)`
        : `${attemptsUsed}/${task.maxAttempts} lượt (còn ${Math.max(0, task.maxAttempts - attemptsUsed)})`;
  return (
    <div
      className={cn(
        'relative flex flex-col overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md md:rounded-3xl md:p-6',
        task.dueSoon ? 'border-2 border-red-200' : 'border border-line',
        task.isClosed && 'opacity-80',
      )}
    >
      {task.dueSoon && (
        <div className="absolute right-0 top-0 flex items-center gap-1 rounded-bl-xl border-b border-l border-red-200 bg-red-100 px-3 py-1.5 text-[10px] font-bold text-red-600 md:text-xs">
          <AlarmClock className="h-3.5 w-3.5 animate-pulse" /> Sắp hết hạn
        </div>
      )}

      <div className={cn('mb-3 flex items-center gap-2 md:mb-4', task.dueSoon && 'mt-3 md:mt-2')}>
        <span className="rounded bg-bg2 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted md:text-[10px]">
          {task.className}
        </span>
        <span
          className={cn(
            'rounded px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider md:text-[10px]',
            task.kind === 'exam' ? 'bg-blue-50 text-blue-700' : 'bg-purple-50 text-purple-700',
          )}
        >
          {task.kind === 'exam' ? 'Đề thi' : 'Bài tập'}
        </span>
      </div>

      <h3 className="mb-1.5 text-base font-bold leading-tight text-ink md:mb-2 md:text-lg">
        {task.title}
      </h3>
      <p className="mb-5 line-clamp-2 flex-1 text-xs text-muted md:mb-6 md:text-sm">
        {task.description || 'Hoàn thành đúng hạn để được ghi nhận điểm vào tiến độ học tập.'}
      </p>

      <div className="space-y-2.5 md:space-y-3">
        {task.durationMinutes ? (
          <StatRow icon={Timer} label="Thời lượng" value={`${task.durationMinutes} phút`} />
        ) : null}
        {task.questionCount ? (
          <StatRow icon={ListChecks} label="Số câu" value={`${task.questionCount} câu`} />
        ) : null}
        {task.dueOrClose ? (
          <StatRow
            icon={CalendarClock}
            label={task.kind === 'exam' ? 'Đóng lúc' : 'Hạn nộp'}
            value={new Date(task.dueOrClose).toLocaleString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            })}
          />
        ) : null}
        {task.kind === 'exam' && (
          <StatRow icon={ShieldAlert} label="Giám sát" value="Bật Anti-cheat" danger />
        )}
        {attemptsLabel && <StatRow icon={History} label="Lượt làm" value={attemptsLabel} />}
      </div>

      {task.isClosed ? (
        <span className="mt-5 w-full cursor-not-allowed rounded-xl bg-bg2 py-2.5 text-center text-sm font-bold text-muted md:mt-6 md:py-3">
          Đã đóng
        </span>
      ) : (
        <button
          type="button"
          onClick={open}
          className={cn(
            'mt-5 w-full rounded-xl py-2.5 text-center text-sm font-bold text-white shadow-md transition-colors md:mt-6 md:py-3',
            task.dueSoon
              ? 'bg-red-600 shadow-red-200 hover:bg-red-700'
              : 'bg-ink shadow-transparent hover:bg-ink/85 dark:text-bg',
          )}
        >
          {task.kind === 'exam' ? 'Vào phòng thi' : 'Vào làm bài'}
        </button>
      )}
    </div>
  );
}

function AssignedTaskList({ tasks }: { tasks: AssignedTask[] }) {
  const attemptQueries = useQueries({
    queries: tasks.map((t) => ({
      queryKey: [t.kind === 'exam' ? 'exams' : 'assignments', t.id, 'submissions', 'mine'],
      queryFn: () =>
        apiClient.get<unknown[]>(
          t.kind === 'exam'
            ? `/exams/${t.id}/submissions/mine`
            : `/assignments/${t.id}/submissions/mine`,
        ),
    })),
  });

  if (tasks.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line p-6 text-sm text-muted">
        Chưa có đề thi hoặc bài tập nào được giao.
      </p>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-3">
      {tasks.map((t, i) => (
        <AssignedCard
          key={`${t.kind}-${t.id}`}
          task={t}
          attemptsUsed={attemptQueries[i]?.data?.length ?? null}
        />
      ))}
    </div>
  );
}

// ── Library (Kho đề tự luyện) tab ────────────────────────────────────────────

function LibraryTab({ exams }: { exams: ExamSummary[] }) {
  const { openExam } = useTakeFlow();
  const [search, setSearch] = useState('');
  const [gradeId, setGradeId] = useState('');

  const grades = useQuery({
    queryKey: ['grades'],
    queryFn: () => apiClient.get<{ id: number; name: string | null }[]>('/grades'),
  });
  const gradeNameById = new Map((grades.data ?? []).map((g) => [g.id, g.name]));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exams
      .filter((e) => !q || e.title.toLowerCase().includes(q))
      .filter((e) => !gradeId || e.gradeId === Number(gradeId));
  }, [exams, search, gradeId]);

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row md:gap-4">
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm tên đề thi, mã đề..."
            className="w-full rounded-xl border border-line bg-card py-2.5 pl-10 pr-4 text-sm text-ink outline-none transition-all focus:border-ink focus:ring-1 focus:ring-ink md:rounded-lg md:py-2"
          />
        </div>
        <select
          value={gradeId}
          onChange={(e) => setGradeId(e.target.value)}
          className="rounded-xl border border-line bg-card px-4 py-2.5 text-sm text-ink outline-none transition-all focus:border-ink focus:ring-1 focus:ring-ink md:rounded-lg md:py-2"
        >
          <option value="">Tất cả khối lớp</option>
          {grades.data?.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-6 text-sm text-muted">
          {exams.length === 0 ? 'Chưa có đề thi nào trong kho.' : 'Không tìm thấy đề phù hợp với bộ lọc hiện tại.'}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((e) => (
            <button
              type="button"
              key={e.id}
              onClick={() => openExam(e.id)}
              className="group flex cursor-pointer flex-col rounded-2xl border border-line bg-card p-5 text-left shadow-sm transition-all hover:border-blue-400 hover:shadow-md"
            >
              <div className="mb-3 flex flex-wrap items-start justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-700 dark:bg-blue-500/10 dark:text-blue-400 md:text-xs">
                    Kho đề chung
                  </span>
                  {e.gradeId != null && gradeNameById.get(e.gradeId) && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-700 dark:text-slate-300 md:text-xs">
                      {gradeNameById.get(e.gradeId)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {e.isPremium && (
                    <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:bg-amber-500/10 dark:text-amber-400 md:text-xs">
                      Premium
                    </span>
                  )}
                  <div className="flex items-center gap-1 rounded bg-bg2 px-2 py-0.5 text-[10px] text-muted md:text-xs">
                    <Users className="h-3.5 w-3.5" /> Công khai
                  </div>
                </div>
              </div>
              <h4 className="mb-1.5 font-bold text-ink transition-colors group-hover:text-blue-600 md:mb-2">
                {e.title}
              </h4>
              <p className="mb-4 line-clamp-2 flex-1 text-xs text-muted">
                {e.description || 'Đề luyện tập trong kho chung, làm không giới hạn số lần.'}
              </p>
              <div className="mt-auto flex items-center gap-3 border-t border-line pt-3 text-[11px] font-medium text-muted md:gap-4 md:text-xs">
                <span className="flex items-center gap-1">
                  <Timer className="h-3.5 w-3.5" /> {e.durationMinutes}p
                </span>
                {e.questionCount ? (
                  <span className="flex items-center gap-1">
                    <ListChecks className="h-3.5 w-3.5" /> {e.questionCount} câu
                  </span>
                ) : null}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Lịch sử điểm tab (table) ─────────────────────────────────────────────────

function scoreColor(score: number | null) {
  if (score === null) return 'text-ink';
  if (score >= 8) return 'text-emerald-600';
  if (score >= 5) return 'text-blue-600';
  return 'text-red-600';
}

function ScoreHistoryTable({ items }: { items: HistoryItem[] }) {
  const { openAssignment } = useTakeFlow();
  if (items.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line p-6 text-sm text-muted">
        Chưa có điểm đề thi/bài tập nào.
      </p>
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm md:rounded-3xl">
      <div className="hide-scrollbar overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-left md:min-w-full">
          <thead>
            <tr className="border-b border-line bg-bg2/80 text-[10px] font-bold uppercase text-muted md:text-xs">
              <th className="p-3 pl-4 md:p-4 md:pl-6">Tên bài</th>
              <th className="hidden p-3 sm:table-cell md:p-4">Loại</th>
              <th className="hidden p-3 lg:table-cell md:p-4">Ngày nộp</th>
              <th className="p-3 md:p-4">Trạng thái</th>
              <th className="p-3 text-center md:p-4">Điểm số</th>
              <th className="p-3 pr-4 md:p-4 md:pr-6" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-xs md:text-sm">
            {items.map((item) => {
              const pending = item.score === null;
              const href = item.type === 'exam' ? `/student/exams/review/${item.id}` : null;
              return (
                <tr key={`${item.type}-${item.id}`} className="transition-colors hover:bg-bg2">
                  <td className="max-w-[160px] p-3 pl-4 md:max-w-none md:p-4 md:pl-6">
                    <p className="truncate font-bold text-ink">{item.title}</p>
                    <p className="mt-0.5 truncate text-[10px] text-muted sm:hidden">
                      {item.type === 'exam' ? 'Đề thi' : 'Bài tập'}
                    </p>
                  </td>
                  <td className="hidden p-3 text-muted sm:table-cell md:p-4">
                    {item.type === 'exam' ? 'Đề thi' : 'Bài tập'}
                  </td>
                  <td className="hidden p-3 text-muted lg:table-cell md:p-4">
                    {item.date ? new Date(item.date).toLocaleDateString('vi-VN') : '--'}
                  </td>
                  <td className="p-3 md:p-4">
                    {pending ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-yellow-200 bg-yellow-50 px-2 py-1 text-[10px] font-bold text-yellow-700 md:px-2.5 md:text-xs">
                        <Hourglass className="h-3.5 w-3.5" /> Chờ chấm
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-green-200 bg-green-50 px-2 py-1 text-[10px] font-bold text-green-700 md:px-2.5 md:text-xs">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Đã có điểm
                      </span>
                    )}
                  </td>
                  <td className={cn('p-3 text-center font-black md:p-4', scoreColor(item.score))}>
                    {item.score ?? '--'}{' '}
                    <span className="text-[10px] font-medium text-muted">/10</span>
                  </td>
                  <td className="p-3 pr-4 text-right md:p-4 md:pr-6">
                    {pending ? (
                      <span className="cursor-not-allowed whitespace-nowrap rounded-lg border border-line px-2.5 py-1.5 text-[10px] font-medium text-muted md:px-3 md:text-xs">
                        Xem lại
                      </span>
                    ) : href ? (
                      <Link
                        href={href}
                        className="whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-[10px] font-bold text-white shadow-sm transition-colors hover:bg-ink/85 dark:text-bg md:px-3 md:text-xs"
                      >
                        Chi tiết
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openAssignment(item.parentId)}
                        className="whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-[10px] font-bold text-white shadow-sm transition-colors hover:bg-ink/85 dark:text-bg md:px-3 md:text-xs"
                      >
                        Chi tiết
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

function ExamsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Tab lives in the URL so that navigating to a "Chi tiết" link and hitting
  // back restores the exact tab the student was on (e.g. Lịch sử điểm),
  // instead of resetting to "Đề được giao" on remount.
  const tabParam = searchParams.get('tab');
  const tab: TabKey =
    tabParam === 'library' || tabParam === 'score-history' ? tabParam : 'assigned';
  const setTab = (next: TabKey) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'assigned') params.delete('tab');
    else params.set('tab', next);
    const query = params.toString();
    router.replace(query ? `/student/exams?${query}` : '/student/exams', { scroll: false });
  };

  const classes = useQuery({
    queryKey: queryKeys.classes.mine(),
    queryFn: () => apiClient.get<ClassSummary[]>('/classes/mine'),
  });
  const approvedClasses = classes.data?.filter((c) => c.membershipStatus === 'approved') ?? [];
  const classNameById = new Map(approvedClasses.map((c) => [c.id, c.name]));

  const classExams = useQuery({
    queryKey: queryKeys.exams.list({ scope: 'class' }),
    queryFn: async () => {
      const all = await Promise.all(
        approvedClasses.map((c) => apiClient.get<ExamSummary[]>(`/exams?classId=${c.id}`)),
      );
      return all.flat();
    },
    enabled: approvedClasses.length > 0,
  });

  const classAssignments = useQuery({
    queryKey: ['assignments', 'mine-all-classes'],
    queryFn: async () => {
      const all = await Promise.all(
        approvedClasses.map((c) =>
          apiClient.get<AssignmentSummary[]>(`/assignments?classId=${c.id}`),
        ),
      );
      return all.flat();
    },
    enabled: approvedClasses.length > 0,
  });

  const libraryExams = useQuery({
    queryKey: queryKeys.exams.list({ scope: 'library' }),
    queryFn: () => apiClient.get<ExamSummary[]>('/exams?scope=library'),
  });

  const stats = useQuery({
    queryKey: queryKeys.statistics.me(),
    queryFn: () => apiClient.get<StatisticsBundle>('/statistics/me'),
  });

  // A task is only "not yet expired" while its deadline is still in the
  // future — status:'closed' is a manual teacher action, but the deadline
  // itself must lock the card the moment it passes, since the backend
  // already rejects start/submit attempts past endTime/dueDate regardless
  // of status.
  const isPastDeadline = (iso: string | null) =>
    iso ? new Date(iso).getTime() < Date.now() : false;
  const dueSoon = (iso: string | null, closed: boolean) => {
    if (closed || !iso) return false;
    const diff = new Date(iso).getTime() - Date.now();
    return diff > 0 && diff < 24 * 60 * 60 * 1000;
  };

  const assignedTasks: AssignedTask[] = [
    ...(classExams.data ?? []).map((e) => {
      const isClosed = e.status === 'closed' || isPastDeadline(e.endTime);
      return {
        kind: 'exam' as const,
        id: e.id,
        title: e.title,
        description: e.description,
        className: (e.classId != null ? classNameById.get(e.classId) : null) ?? 'Lớp học',
        dueOrClose: e.endTime,
        isClosed,
        dueSoon: dueSoon(e.endTime, isClosed),
        durationMinutes: e.durationMinutes,
        questionCount: e.questionCount,
        maxAttempts: e.maxAttempts,
      };
    }),
    ...(classAssignments.data ?? []).map((a) => {
      const isClosed = a.status === 'closed' || (isPastDeadline(a.dueDate) && !a.allowLateSubmit);
      return {
        kind: 'assignment' as const,
        id: a.id,
        title: a.title,
        description: a.description,
        className: classNameById.get(a.classId) ?? 'Lớp học',
        dueOrClose: a.dueDate,
        isClosed,
        dueSoon: dueSoon(a.dueDate, isClosed),
        durationMinutes: a.durationMinutes,
        questionCount: a.questionCount,
        maxAttempts: a.maxAttempts,
      };
    }),
  ].sort(
    (a, b) => Number(a.isClosed) - Number(b.isClosed) || Number(b.dueSoon) - Number(a.dueSoon),
  );

  const scoreHistory = (stats.data?.history ?? [])
    .filter((h) => h.type === 'exam' || h.type === 'assignment')
    .sort(
      (a, b) =>
        (b.date ? new Date(b.date).getTime() : 0) - (a.date ? new Date(a.date).getTime() : 0),
    );

  const activeCount = assignedTasks.filter((x) => !x.isClosed).length;
  const loadingAssigned =
    classes.isLoading ||
    (approvedClasses.length > 0 && (classExams.isLoading || classAssignments.isLoading));

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink md:text-3xl">
          Kỳ thi & Đánh giá năng lực
        </h1>
        <p className="mt-1 text-sm text-muted md:mt-2 md:text-base">
          Quản lý các bài kiểm tra được giao, làm đề tự luyện và xem lại lịch sử điểm.
        </p>
      </div>

      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="hide-scrollbar w-full overflow-x-auto pb-1 md:w-auto md:pb-0">
          <div className="flex w-max items-center gap-1 rounded-xl bg-bg2 p-1 shadow-inner md:p-1.5">
            {TABS.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={cn(
                    'flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs transition-all md:gap-2 md:px-6 md:py-2.5 md:text-sm',
                    active
                      ? 'bg-card font-bold text-ink shadow-sm'
                      : 'font-medium text-muted hover:text-ink',
                  )}
                >
                  <t.icon className="h-4 w-4 md:h-[18px] md:w-[18px]" /> {t.label}
                  {t.key === 'assigned' && activeCount > 0 && (
                    <span
                      className={cn(
                        'ml-1 rounded-full px-1.5 py-0.5 text-[10px]',
                        active ? 'bg-red-100 text-red-600' : 'bg-line text-muted',
                      )}
                    >
                      {activeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <ExamCodeModal />
      </div>

      {tab === 'assigned' &&
        (loadingAssigned ? (
          <p className="text-sm text-muted">Đang tải...</p>
        ) : (
          <AssignedTaskList tasks={assignedTasks} />
        ))}
      {tab === 'library' &&
        (libraryExams.isLoading ? (
          <p className="text-sm text-muted">Đang tải...</p>
        ) : (
          <LibraryTab exams={libraryExams.data ?? []} />
        ))}
      {tab === 'score-history' &&
        (stats.isLoading ? (
          <p className="text-sm text-muted">Đang tải...</p>
        ) : (
          <ScoreHistoryTable items={scoreHistory} />
        ))}
    </div>
  );
}

export default function StudentExamsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Đang tải...</p>}>
      <ExamsContent />
    </Suspense>
  );
}
