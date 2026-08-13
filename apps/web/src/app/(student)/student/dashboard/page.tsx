'use client';

import type {
  AssignmentSummary,
  ClassSummary,
  ContinueLearningInfo,
  ExamSummary,
  GamificationProfile,
  Grade,
  LeaderboardEntry,
  StatisticsBundle,
  TopicGroup,
} from '@mathverse/shared-types';
import { useQueries, useQuery } from '@tanstack/react-query';
import {
  AlarmClock,
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock3,
  Flame,
  GraduationCap,
  Medal,
  PenLine,
  PlayCircle,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { queryKeys } from '@/lib/query-keys';
import { useTakeFlow } from '@/lib/take-flow-context';
import { cn } from '@/lib/utils';

function timeOfDayGreeting() {
  const hour = new Date().getHours();
  if (hour < 11) return 'buổi sáng';
  if (hour < 18) return 'buổi chiều';
  return 'buổi tối';
}

function StatTile({
  icon: Icon,
  label,
  value,
  unit,
  tint,
}: {
  icon: typeof Flame;
  label: string;
  value: string | number;
  unit?: string;
  tint: 'blue' | 'green' | 'purple';
}) {
  const tints = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    purple: 'bg-purple-50 text-purple-600',
  };
  return (
    <div className="rounded-2xl border border-line bg-card p-3 shadow-sm transition-shadow hover:shadow-md md:rounded-3xl md:p-5">
      <div className="mb-1 flex items-center gap-1.5 md:mb-3 md:gap-3">
        <span
          className={cn(
            'flex h-6 w-6 items-center justify-center rounded-full md:h-10 md:w-10',
            tints[tint],
          )}
        >
          <Icon className="h-3 w-3 md:h-5 md:w-5" />
        </span>
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted md:text-sm">
          {label}
        </span>
      </div>
      <div className="flex items-baseline gap-1">
        <h3 className="text-xl font-black text-ink md:text-3xl">{value}</h3>
        {unit && <span className="text-[9px] font-medium text-muted md:text-sm">{unit}</span>}
      </div>
    </div>
  );
}

const QUICK_LINKS = [
  { href: '/student/lessons', label: 'Học bài', icon: GraduationCap },
  { href: '/student/exams', label: 'Kiểm tra', icon: PenLine },
  { href: '/student/achievements', label: 'Thành tích', icon: Trophy },
  { href: '/student/ai-assistant', label: 'Trợ lý AI', icon: Bot },
];

function dueLabel(dueDate: string) {
  const diffMs = new Date(dueDate).getTime() - Date.now();
  if (diffMs < 0) return { text: 'Quá hạn — vẫn nộp được (muộn)', danger: true };
  const isToday = new Date(dueDate).toDateString() === new Date().toDateString();
  if (isToday) return { text: 'Hạn: 23:59 hôm nay', danger: true };
  if (diffMs < 24 * 60 * 60 * 1000) return { text: 'Hạn: Ngày mai', danger: false };
  return { text: `Hạn: ${new Date(dueDate).toLocaleDateString('vi-VN')}`, danger: false };
}

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const { openAssignment, openExam } = useTakeFlow();

  const gamification = useQuery({
    queryKey: queryKeys.gamification(),
    queryFn: () => apiClient.get<GamificationProfile>('/gamification/me'),
  });

  const stats = useQuery({
    queryKey: queryKeys.statistics.me(),
    queryFn: () => apiClient.get<StatisticsBundle>('/statistics/me'),
  });
  const history = stats.data?.history ?? [];
  const totalHours = (
    history.reduce((acc, h) => acc + (h.timeSpentSeconds ?? 0), 0) / 3600
  ).toFixed(1);
  const scored = history.filter((h) => h.score !== null).map((h) => h.score!);
  const avgScore =
    scored.length > 0 ? (scored.reduce((a, b) => a + b, 0) / scored.length).toFixed(1) : '—';

  const classes = useQuery({
    queryKey: queryKeys.classes.mine(),
    queryFn: () => apiClient.get<ClassSummary[]>('/classes/mine'),
  });
  const approvedClasses = classes.data?.filter((c) => c.membershipStatus === 'approved') ?? [];

  const leaderboard = useQuery({
    queryKey: queryKeys.statistics.leaderboard(),
    queryFn: () => apiClient.get<LeaderboardEntry[]>('/statistics/leaderboard'),
  });

  const grades = useQuery({
    queryKey: ['grades'],
    queryFn: () => apiClient.get<Grade[]>('/grades'),
  });

  const continueLearning = useQuery({
    queryKey: ['lessons', 'continue'],
    queryFn: () => apiClient.get<ContinueLearningInfo | null>('/lessons/continue'),
  });
  const continueChapterProgress = continueLearning.data
    ? stats.data?.lessonProgress.byParent.find(
        (p) => p.parentType === 'chapter' && p.parentId === continueLearning.data!.chapterId,
      )
    : undefined;
  const continueGradeName = grades.data?.find((g) => g.id === continueLearning.data?.gradeId)?.name;
  const fallbackGradeId = continueLearning.data?.gradeId ?? grades.data?.[0]?.id;

  const topicGroups = useQuery({
    queryKey: ['topic-groups'],
    queryFn: () => apiClient.get<TopicGroup[]>('/topic-groups'),
  });

  const assignmentQueries = useQueries({
    queries: approvedClasses.map((c) => ({
      queryKey: queryKeys.assignments.list(c.id),
      queryFn: () => apiClient.get<AssignmentSummary[]>(`/assignments?classId=${c.id}`),
      enabled: approvedClasses.length > 0,
    })),
  });
  const examQueries = useQueries({
    queries: approvedClasses.map((c) => ({
      queryKey: ['exams', { classId: c.id }],
      queryFn: () => apiClient.get<ExamSummary[]>(`/exams?classId=${c.id}`),
      enabled: approvedClasses.length > 0,
    })),
  });
  const classById = new Map(approvedClasses.map((c) => [c.id, c]));
  // Only tasks whose deadline is still in the future belong on a "việc cần
  // làm" widget — an assignment/exam past its dueDate/endTime is no longer
  // actionable (the backend already rejects late start/submit unless
  // allowLateSubmit), so it shouldn't linger here looking urgent.
  const notExpired = (iso: string) => new Date(iso).getTime() > Date.now();
  const dueSoon = [
    ...assignmentQueries
      .flatMap((q) => q.data ?? [])
      .filter(
        (a) =>
          a.status === 'published' && a.dueDate && (notExpired(a.dueDate) || a.allowLateSubmit),
      )
      .map((a) => ({
        id: `a${a.id}`,
        title: a.title,
        classInfo: classById.get(a.classId),
        dueDate: a.dueDate!,
        kind: 'assignment' as const,
        entityId: a.id,
      })),
    ...examQueries
      .flatMap((q) => q.data ?? [])
      .filter((e) => e.status === 'published' && e.endTime && notExpired(e.endTime))
      .map((e) => ({
        id: `e${e.id}`,
        title: e.title,
        classInfo: e.classId ? classById.get(e.classId) : undefined,
        dueDate: e.endTime!,
        kind: 'exam' as const,
        entityId: e.id,
      })),
  ]
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
    .slice(0, 4);

  const firstClass = approvedClasses[0];

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-end gap-2 text-2xl font-black tracking-tight text-ink md:text-3xl">
            Chào {timeOfDayGreeting()}, {user?.fullName ?? user?.email}!
            {/* eslint-disable-next-line @next/next/no-img-element -- animated GIF; next/image would need unoptimized to keep it moving, plain <img> is simpler here */}
            <img src="/hi.gif" alt="" className="h-11 w-11 shrink-0 md:h-12 md:w-12" />
          </h1>
          <p className="mt-1 text-muted">Hôm nay là một ngày tuyệt vời để chinh phục Toán học.</p>
        </div>
        {gamification.data && gamification.data.currentStreak > 0 && (
          <div className="flex w-fit items-center gap-2 rounded-full border border-orange-200/60 bg-gradient-to-r from-orange-50 to-red-50 px-4 py-2 shadow-sm">
            <Flame className="h-4 w-4 animate-pulse text-orange-500" />
            <span className="text-sm font-bold text-orange-600">
              {gamification.data.currentStreak} Ngày học liên tiếp!
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2.5 md:gap-6">
        <StatTile icon={Clock3} label="Giờ học" value={totalHours} unit="giờ" tint="blue" />
        <StatTile
          icon={CheckCircle2}
          label="Đã làm"
          value={history.length}
          unit="bài"
          tint="green"
        />
        <StatTile icon={Star} label="Điểm TB" value={avgScore} unit="/ 10" tint="purple" />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 md:gap-8 lg:grid-cols-12">
        <div className="flex flex-col gap-6 md:gap-8 lg:col-span-8">
          <section>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {QUICK_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-card p-4 text-center transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-bg2 text-muted">
                    <link.icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-bold text-ink">{link.label}</span>
                </Link>
              ))}
            </div>
          </section>

          {continueLearning.data && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-ink md:mb-4 md:text-lg">
                <PlayCircle className="h-5 w-5 text-accent-ink" /> Đang học dở dang
              </h2>
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-accent to-indigo-800 p-1 shadow-lg md:rounded-3xl">
                <div className="relative z-10 flex flex-col items-center gap-5 rounded-[14px] bg-card p-5 dark:bg-slate-800 sm:flex-row md:gap-8 md:rounded-[26px] md:p-8">
                  <div className="relative h-20 w-20 shrink-0 md:h-28 md:w-28">
                    <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                      <path
                        className="text-bg2"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                      />
                      <path
                        className="text-accent"
                        strokeDasharray={`${continueChapterProgress?.percent ?? 0}, 100`}
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-lg font-black text-ink md:text-xl">
                        {continueChapterProgress?.percent ?? 0}%
                      </span>
                    </div>
                  </div>
                  <div className="w-full flex-1 text-center sm:text-left">
                    {(continueGradeName || continueLearning.data.chapterName) && (
                      <div className="mb-2 flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-accent-ink sm:justify-start md:text-xs">
                        {continueGradeName}
                        {continueGradeName && continueLearning.data.chapterName && (
                          <ArrowRight className="h-3 w-3" />
                        )}
                        {continueLearning.data.chapterName}
                      </div>
                    )}
                    <h3 className="mb-1.5 text-lg font-bold leading-tight text-ink md:text-xl">
                      {continueLearning.data.lessonTitle}
                    </h3>
                    <div className="mt-4 flex flex-col gap-2.5 sm:flex-row md:mt-6">
                      <Link
                        href={`/student/lessons/${continueLearning.data.gradeId}/l/${continueLearning.data.lessonId}/${continueLearning.data.part}`}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-ink px-6 py-3 text-xs font-bold text-white shadow-md transition-colors hover:bg-ink/85 dark:text-bg sm:flex-none md:text-sm"
                      >
                        <PlayCircle className="h-4 w-4" /> Học tiếp
                      </Link>
                      <Link
                        href={`/student/lessons/${continueLearning.data.gradeId}`}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-bg2 px-6 py-3 text-xs font-bold text-ink transition-colors hover:bg-line/40 sm:flex-none md:text-sm"
                      >
                        Xem toàn bộ chương
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {(topicGroups.data?.length ?? 0) > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-ink md:mb-4 md:text-lg">
                <Sparkles className="h-5 w-5 text-purple-600" /> Chuyên đề nâng cao
              </h2>
              <div className="hide-scrollbar flex snap-x gap-4 overflow-x-auto pb-2">
                {topicGroups.data!.slice(0, 4).map((group) => (
                  <Link
                    key={group.id}
                    href={
                      fallbackGradeId ? `/student/lessons/${fallbackGradeId}` : '/student/lessons'
                    }
                    className="group min-w-[220px] shrink-0 snap-start rounded-2xl border border-line bg-card p-5 shadow-sm transition-all hover:border-accent/40 hover:shadow-md"
                  >
                    <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600 transition-transform group-hover:scale-110">
                      <Sparkles className="h-5 w-5" />
                    </span>
                    <h4 className="mb-1 text-sm font-bold text-ink md:text-base">
                      {group.name ?? `Chuyên đề #${group.id}`}
                    </h4>
                    <div className="mt-3 flex items-center gap-1 text-xs font-bold text-purple-600 transition-transform group-hover:translate-x-1">
                      Khám phá <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="flex flex-col gap-6 lg:col-span-4">
          <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm md:rounded-3xl">
            <div className="flex items-center justify-between border-b border-line bg-bg2/80 px-4 py-3 md:px-5 md:py-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <AlarmClock className="h-4 w-4 text-red-500" /> Việc cần làm
              </h2>
              {dueSoon.length > 0 && (
                <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold text-red-600">
                  {dueSoon.length} Bài
                </span>
              )}
            </div>
            <div className="divide-y divide-line">
              {dueSoon.length === 0 && (
                <p className="p-4 text-sm text-muted">Không có bài nào sắp đến hạn.</p>
              )}
              {dueSoon.map((item) => {
                const due = dueLabel(item.dueDate);
                return (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() =>
                      item.kind === 'assignment'
                        ? openAssignment(item.entityId)
                        : openExam(item.entityId)
                    }
                    className="group block w-full p-4 text-left transition-colors hover:bg-bg2"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 border-line text-transparent transition-colors group-hover:border-ink group-hover:text-ink">
                        <CheckCircle2 className="h-3 w-3" />
                      </span>
                      <div>
                        <h4 className="mb-0.5 text-sm font-bold text-ink transition-colors group-hover:text-accent-ink">
                          {item.title}
                        </h4>
                        {item.classInfo && (
                          <p className="mb-2 text-xs text-muted">
                            {item.classInfo.name} • {item.classInfo.subject}
                          </p>
                        )}
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold',
                            due.danger
                              ? 'border-red-100 bg-red-50 text-red-600'
                              : 'border-orange-100 bg-orange-50 text-orange-600',
                          )}
                        >
                          {due.text}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm md:rounded-3xl">
            <div className="flex items-center justify-between border-b border-line bg-bg2/80 px-4 py-3 md:px-5 md:py-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                <Medal className="h-4 w-4 text-amber-500" /> Bảng xếp hạng
              </h2>
              {firstClass && (
                <span className="rounded-full bg-bg2 px-2.5 py-0.5 text-[10px] font-bold text-muted">
                  {firstClass.name}
                </span>
              )}
            </div>
            {leaderboard.isLoading && <p className="p-4 text-sm text-muted">Đang tải...</p>}
            {leaderboard.data?.length === 0 && (
              <p className="p-4 text-sm text-muted">Chưa có dữ liệu.</p>
            )}
            <div className="space-y-1 p-2">
              {leaderboard.data?.slice(0, 5).map((entry, i) => {
                const isMe = entry.studentId === user?.id;
                return (
                  <div
                    key={entry.studentId}
                    className={cn(
                      'flex items-center justify-between rounded-xl p-2',
                      isMe
                        ? 'relative z-10 scale-[1.02] bg-accent text-white shadow-md'
                        : i === 0
                          ? 'border border-amber-100 bg-gradient-to-r from-amber-50 to-transparent dark:border-amber-500/20 dark:from-amber-500/10'
                          : 'hover:bg-bg2',
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          'w-5 text-center font-black',
                          isMe ? 'text-white' : i === 0 ? 'text-amber-500' : 'text-muted',
                        )}
                      >
                        {i + 1}
                      </span>
                      <span
                        className={cn(
                          'flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold',
                          isMe ? 'bg-accent text-white' : 'bg-bg2 text-muted',
                        )}
                      >
                        {(entry.fullName ?? '?').charAt(0).toUpperCase()}
                      </span>
                      <span className={cn('text-sm font-bold', !isMe && 'text-ink')}>
                        {entry.fullName ?? 'Học sinh'}
                        {isMe && (
                          <span className="ml-1 text-[10px] font-normal opacity-70">(Bạn)</span>
                        )}
                      </span>
                    </div>
                    <span
                      className={cn(
                        'text-xs font-black',
                        isMe ? 'text-white' : i === 0 ? 'text-amber-600' : 'text-muted',
                      )}
                    >
                      {entry.averageScore.toFixed(1)} pt
                    </span>
                  </div>
                );
              })}
            </div>
            {firstClass && (
              <Link
                href={`/student/classes/${firstClass.id}`}
                className="block border-t border-line py-3 text-center text-xs font-bold uppercase tracking-wider text-accent-ink transition-colors hover:bg-bg2"
              >
                Xem chi tiết lớp
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
