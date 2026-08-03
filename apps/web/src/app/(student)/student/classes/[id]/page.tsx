'use client';

import type {
  AssignmentSubmissionSummary,
  AssignmentSummary,
  ClassAnnouncement,
  ClassSummary,
  ScheduleEvent,
} from '@mathverse/shared-types';
import { useQueries, useQuery } from '@tanstack/react-query';
import {
  AlarmClock,
  Bell,
  Calendar,
  CheckCircle2,
  Lock,
  Megaphone,
  MessageSquare,
  PenLine,
  PlayCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ClassChatPanel } from '@/components/shared/class-chat-panel';
import { Badge } from '@/components/ui/badge';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useTakeFlow } from '@/lib/take-flow-context';
import { cn } from '@/lib/utils';

type TabKey = 'chat' | 'assignments' | 'announcements' | 'schedule';

const TABS: { key: TabKey; label: string; icon: typeof Bell }[] = [
  { key: 'announcements', label: 'Thông báo', icon: Megaphone },
  { key: 'assignments', label: 'Bài tập', icon: PenLine },
  { key: 'chat', label: 'Chat lớp', icon: MessageSquare },
  { key: 'schedule', label: 'Lịch học', icon: Calendar },
];

const EVENT_TYPE_LABEL: Record<string, string> = {
  class_session: 'Buổi học',
  exam: 'Kiểm tra',
  deadline: 'Hạn nộp bài',
  other: 'Khác',
};

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
}

function scoreColor(score: number) {
  if (score >= 8) return 'text-emerald-600';
  if (score >= 5) return 'text-blue-600';
  return 'text-red-600';
}

function AnnouncementsPanel({ classId }: { classId: number }) {
  const announcements = useQuery({
    queryKey: queryKeys.classes.announcements(classId),
    queryFn: () => apiClient.get<ClassAnnouncement[]>(`/classes/${classId}/announcements`),
  });

  return (
    <div className="flex flex-col gap-3">
      {announcements.isLoading && <p className="text-sm text-muted">Đang tải...</p>}
      {announcements.data?.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line p-6 text-sm text-muted">
          Chưa có thông báo nào.
        </p>
      )}
      {announcements.data?.map((a) => (
        <div key={a.id} className="rounded-2xl border border-line bg-card p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Megaphone className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              {a.title && <div className="font-bold text-ink">{a.title}</div>}
              <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{a.content}</p>
              <div className="mt-2 text-xs font-medium text-muted">
                {formatDateTime(a.createdAt)}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

type AssignmentFilter = 'all' | 'pending' | 'submitted' | 'overdue';

const ASSIGNMENT_FILTERS: { key: AssignmentFilter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'pending', label: 'Chưa hoàn thành' },
  { key: 'submitted', label: 'Đã nộp' },
  { key: 'overdue', label: 'Quá hạn' },
];

function AssignmentsPanel({ classId }: { classId: number }) {
  const [filter, setFilter] = useState<AssignmentFilter>('all');
  const { openAssignment } = useTakeFlow();

  const assignments = useQuery({
    queryKey: queryKeys.assignments.list(classId),
    queryFn: () => apiClient.get<AssignmentSummary[]>(`/assignments?classId=${classId}`),
  });

  const submissionQueries = useQueries({
    queries: (assignments.data ?? []).map((a) => ({
      queryKey: ['assignments', a.id, 'submissions', 'mine'],
      queryFn: () =>
        apiClient.get<AssignmentSubmissionSummary[]>(`/assignments/${a.id}/submissions/mine`),
    })),
  });

  if (assignments.isLoading) return <p className="text-sm text-muted">Đang tải...</p>;
  if (!assignments.data || assignments.data.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line p-6 text-sm text-muted">
        Chưa có bài tập nào.
      </p>
    );
  }

  const rows = assignments.data.map((a, i) => {
    const submission = submissionQueries[i]?.data?.[0] ?? null;
    // status:'closed' is a manual teacher action — the dueDate itself must
    // also close the assignment once it passes (unless late submit is
    // allowed), matching what the backend actually enforces on submit.
    const pastDue = a.dueDate ? new Date(a.dueDate).getTime() < Date.now() : false;
    const isClosed = a.status === 'closed' || (pastDue && !a.allowLateSubmit);
    const overdue = isClosed && !submission;
    const dueSoon =
      !submission && !isClosed && a.dueDate
        ? (() => {
            const diff = new Date(a.dueDate).getTime() - Date.now();
            return diff > 0 && diff < 24 * 60 * 60 * 1000;
          })()
        : false;
    const status: AssignmentFilter = submission ? 'submitted' : overdue ? 'overdue' : 'pending';
    return { assignment: a, submission, isClosed, overdue, dueSoon, status };
  });

  const counts = {
    all: rows.length,
    pending: rows.filter((r) => r.status === 'pending').length,
    submitted: rows.filter((r) => r.status === 'submitted').length,
    overdue: rows.filter((r) => r.status === 'overdue').length,
  };
  const dueSoonCount = rows.filter((r) => r.dueSoon).length;
  const filtered = filter === 'all' ? rows : rows.filter((r) => r.status === filter);

  return (
    <div className="flex flex-col gap-4">
      {(dueSoonCount > 0 || counts.pending > 0) && (
        <div className="hide-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          {dueSoonCount > 0 && (
            <div className="flex shrink-0 items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-2">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
              <span className="text-xs font-bold text-red-700">{dueSoonCount} bài sắp đến hạn</span>
            </div>
          )}
          <div className="flex shrink-0 items-center gap-2 rounded-xl border border-line bg-card px-4 py-2">
            <span className="text-xs font-bold text-ink">{counts.pending} bài chưa làm</span>
          </div>
        </div>
      )}

      <div className="hide-scrollbar -mb-px flex gap-5 overflow-x-auto border-b border-line">
        {ASSIGNMENT_FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              'flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-1 py-3 text-sm font-bold transition-colors',
              filter === f.key
                ? 'border-accent text-accent-ink'
                : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {f.label} ({counts[f.key]})
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {filtered.map(({ assignment: a, submission, overdue, dueSoon }) => (
          <div
            key={a.id}
            className={cn(
              'relative flex flex-col gap-4 overflow-hidden rounded-2xl border p-4 shadow-sm transition-all hover:shadow-md sm:flex-row sm:items-center sm:justify-between md:p-5',
              dueSoon
                ? 'border-red-200 bg-card'
                : overdue
                  ? 'border-line bg-bg2 opacity-70 grayscale'
                  : 'border-line bg-card',
            )}
          >
            {dueSoon && <span className="absolute inset-y-0 left-0 w-1 bg-red-500" />}
            <div className="flex items-start gap-4">
              <span
                className={cn(
                  'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl',
                  submission
                    ? 'bg-emerald-50 text-emerald-600'
                    : overdue
                      ? 'bg-line/60 text-muted'
                      : dueSoon
                        ? 'bg-red-50 text-red-500'
                        : 'bg-blue-50 text-blue-600',
                )}
              >
                {submission ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : overdue ? (
                  <Lock className="h-5 w-5" />
                ) : dueSoon ? (
                  <AlarmClock className="h-5 w-5" />
                ) : (
                  <PenLine className="h-5 w-5" />
                )}
              </span>
              <div>
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'rounded px-2 py-0.5 text-[10px] font-bold uppercase',
                      submission
                        ? 'bg-emerald-50 text-emerald-600'
                        : overdue
                          ? 'bg-line/60 text-muted'
                          : dueSoon
                            ? 'bg-red-50 text-red-600'
                            : 'bg-blue-50 text-blue-600',
                    )}
                  >
                    {submission ? 'Đã nộp bài' : overdue ? 'Đã đóng' : 'Bài tập'}
                  </span>
                  {a.dueDate && !submission && (
                    <span
                      className={cn(
                        'flex items-center gap-1 text-xs font-medium',
                        dueSoon ? 'font-bold text-red-500' : 'text-muted',
                      )}
                    >
                      <AlarmClock className="h-3.5 w-3.5" /> Hạn nộp: {formatDateTime(a.dueDate)}
                    </span>
                  )}
                  {submission?.submittedAt && (
                    <span className="text-xs font-medium text-muted">
                      Nộp lúc {formatDateTime(submission.submittedAt)}
                    </span>
                  )}
                </div>
                <h3
                  className={cn(
                    'text-base font-bold leading-tight text-ink',
                    submission && 'text-muted line-through decoration-line',
                  )}
                >
                  {a.title}
                </h3>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-line pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
              {submission ? (
                <>
                  <div className="px-2 text-center sm:text-right">
                    <span
                      className={cn(
                        'block text-2xl font-black',
                        submission.gradedAt
                          ? scoreColor(Number(submission.finalScore ?? 0))
                          : 'text-muted',
                      )}
                    >
                      {submission.gradedAt ? submission.finalScore : '--'}
                    </span>
                    <span className="block text-[10px] font-bold uppercase text-muted">
                      {submission.gradedAt ? 'Điểm' : 'Chờ chấm'}
                    </span>
                  </div>
                  <Link
                    href={`/student/assignments/review/${submission.id}`}
                    className="shrink-0 rounded-xl bg-bg2 px-5 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-line/40"
                  >
                    Xem kết quả
                  </Link>
                </>
              ) : overdue ? (
                <button
                  disabled
                  className="w-full shrink-0 cursor-not-allowed rounded-xl bg-bg2 px-6 py-2.5 text-center text-sm font-bold text-muted sm:w-auto"
                >
                  Không thể làm bài
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAssignment(a.id)}
                  className={cn(
                    'flex w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-6 py-2.5 text-center text-sm font-bold text-white shadow-lg transition-colors sm:w-auto',
                    dueSoon
                      ? 'bg-red-500 shadow-red-200 hover:bg-red-600'
                      : 'bg-ink shadow-ink/10 hover:bg-ink/85',
                  )}
                >
                  <PlayCircle className="h-4 w-4" /> Làm bài ngay
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SchedulePanel({ classId }: { classId: number }) {
  const events = useQuery({
    queryKey: queryKeys.schedule.forClass(classId),
    queryFn: () => apiClient.get<ScheduleEvent[]>(`/schedule-events?classId=${classId}`),
  });
  const sorted = [...(events.data ?? [])].sort(
    (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
  );

  return (
    <div className="flex flex-col gap-3">
      {events.isLoading && <p className="text-sm text-muted">Đang tải...</p>}
      {sorted.length === 0 && !events.isLoading && (
        <p className="rounded-2xl border border-dashed border-line p-6 text-sm text-muted">
          Chưa có sự kiện nào trong lịch học của lớp này.
        </p>
      )}
      {sorted.map((event) => (
        <div
          key={event.id}
          className="flex items-start gap-3 rounded-2xl border border-line bg-card p-4 shadow-sm"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
            <Calendar className="h-4 w-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-ink">{event.title}</span>
              <Badge variant="muted">{EVENT_TYPE_LABEL[event.eventType] ?? event.eventType}</Badge>
            </div>
            <div className="text-xs text-muted">
              {formatDateTime(event.startAt)}
              {event.endAt ? ` – ${formatDateTime(event.endAt)}` : ''}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function StudentClassDetailPage() {
  const params = useParams<{ id: string }>();
  const classId = Number(params.id);
  const [tab, setTab] = useState<TabKey>('announcements');

  const klass = useQuery({
    queryKey: queryKeys.classes.detail(classId),
    queryFn: () => apiClient.get<ClassSummary>(`/classes/${classId}`),
  });

  if (klass.isLoading) return <p className="text-sm text-muted">Đang tải...</p>;
  if (!klass.data) return <p className="text-sm text-red-600">Không tìm thấy lớp học.</p>;

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink md:text-3xl">
          {klass.data.name}
        </h1>
        <p className="mt-1 text-muted">
          {klass.data.subject} · Mã lớp:{' '}
          <span className="font-mono font-bold text-ink">{klass.data.classCode}</span>
        </p>
      </div>

      <div className="flex w-max max-w-full gap-1 overflow-x-auto rounded-xl bg-bg2 p-1.5 shadow-inner">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'flex items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-bold transition-colors',
              tab === t.key ? 'bg-card text-accent-ink shadow-sm' : 'text-muted hover:text-ink',
            )}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'announcements' && <AnnouncementsPanel classId={classId} />}
      {tab === 'assignments' && <AssignmentsPanel classId={classId} />}
      {tab === 'chat' && <ClassChatPanel classId={classId} canModerate={false} compact />}
      {tab === 'schedule' && <SchedulePanel classId={classId} />}
    </div>
  );
}
