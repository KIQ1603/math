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
  ArrowUpRight,
  BookOpen,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Compass,
  Crown,
  Flame,
  GraduationCap,
  Layers,
  Medal,
  PenLine,
  Play,
  PlayCircle,
  Star,
  Target,
  Trophy,
} from 'lucide-react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { queryKeys } from '@/lib/query-keys';
import { useTakeFlow } from '@/lib/take-flow-context';
import { cn } from '@/lib/utils';

const CARD_SURFACE =
  'rounded-2xl border border-line bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04),0_10px_24px_-16px_rgba(15,23,42,0.12)] dark:shadow-[0_1px_0_rgba(255,255,255,0.04)_inset]';

function timeOfDayGreeting() {
  const hour = new Date().getHours();
  if (hour < 11) return 'buổi sáng';
  if (hour < 18) return 'buổi chiều';
  return 'buổi tối';
}

function formattedTodayVi() {
  const now = new Date();
  const formatted = now.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function StatTile({
  icon: Icon,
  label,
  value,
  unit,
  caption,
  tint,
  progressPercent,
  loading,
}: {
  icon: typeof Flame;
  label: string;
  value: string | number;
  unit?: string;
  caption: string;
  tint: 'blue' | 'emerald' | 'amber';
  progressPercent?: number;
  loading?: boolean;
}) {
  const styles = {
    blue: {
      iconBg:
        'bg-gradient-to-br from-blue-500/15 to-sky-500/10 text-blue-600 ring-blue-600/15 dark:from-blue-500/20 dark:to-sky-500/10 dark:text-blue-400 dark:ring-blue-400/25',
      bar: 'from-blue-600 to-sky-400',
      wash: 'from-blue-500/[0.05] via-transparent to-transparent dark:from-blue-500/[0.08]',
    },
    emerald: {
      iconBg:
        'bg-gradient-to-br from-emerald-500/15 to-teal-500/10 text-emerald-600 ring-emerald-600/15 dark:from-emerald-500/20 dark:to-teal-500/10 dark:text-emerald-400 dark:ring-emerald-400/25',
      bar: 'from-emerald-500 to-teal-400',
      wash: 'from-emerald-500/[0.05] via-transparent to-transparent dark:from-emerald-500/[0.08]',
    },
    amber: {
      iconBg:
        'bg-gradient-to-br from-amber-500/15 to-orange-500/10 text-amber-600 ring-amber-600/15 dark:from-amber-500/20 dark:to-orange-500/10 dark:text-amber-400 dark:ring-amber-400/25',
      bar: 'from-amber-500 to-orange-400',
      wash: 'from-amber-500/[0.05] via-transparent to-transparent dark:from-amber-500/[0.08]',
    },
  }[tint];

  return (
    <div
      className={cn(
        CARD_SURFACE,
        'group relative overflow-hidden p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300/90 hover:shadow-[0_12px_28px_-14px_rgba(15,23,42,0.16)] dark:hover:border-slate-700 sm:p-4 md:p-5',
      )}
    >
      {/* Subtle studio corner tint */}
      <div
        aria-hidden="true"
        className={cn('pointer-events-none absolute inset-0 bg-gradient-to-br', styles.wash)}
      />

      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-muted sm:text-xs">
            {label}
          </span>
          <span
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition-transform duration-200 group-hover:scale-105 md:h-9 md:w-9',
              styles.iconBg,
            )}
          >
            <Icon className="h-4 w-4" />
          </span>
        </div>

        <div className="mt-3 flex items-baseline gap-1.5 md:mt-4">
          {loading ? (
            <span className="h-8 w-16 animate-pulse rounded-lg bg-bg2 md:h-9 md:w-20" />
          ) : (
            <>
              <h3 className="text-2xl font-extrabold leading-none tracking-[-0.035em] text-ink tabular-nums sm:text-3xl md:text-[34px]">
                {value}
              </h3>
              {unit && (
                <span className="text-xs font-medium text-muted md:text-sm">{unit}</span>
              )}
            </>
          )}
        </div>

        <div className="mt-3 hidden items-center justify-between gap-3 sm:flex md:mt-4">
          <span className="truncate text-[11px] font-medium text-muted/85">{caption}</span>
          {typeof progressPercent === 'number' && (
            <span className="h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-bg2">
              <span
                className={cn('block h-full rounded-full bg-gradient-to-r', styles.bar)}
                style={{ width: `${Math.min(100, Math.max(8, progressPercent))}%` }}
              />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

const QUICK_LINKS = [
  {
    href: '/student/lessons',
    label: 'Học bài',
    subtitle: 'Bài giảng & lý thuyết',
    icon: GraduationCap,
    iconBg:
      'bg-gradient-to-br from-blue-600 to-blue-500 text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.45)]',
    hoverBorder: 'hover:border-blue-500/40 dark:hover:border-blue-400/40',
  },
  {
    href: '/student/exams',
    label: 'Kiểm tra',
    subtitle: 'Luyện đề & thi thử',
    icon: PenLine,
    iconBg:
      'bg-gradient-to-br from-emerald-600 to-teal-500 text-white shadow-[0_6px_14px_-4px_rgba(16,185,129,0.45)]',
    hoverBorder: 'hover:border-emerald-500/40 dark:hover:border-emerald-400/40',
  },
  {
    href: '/student/achievements',
    label: 'Thành tích',
    subtitle: 'Huy hiệu & cột mốc',
    icon: Trophy,
    iconBg:
      'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-[0_6px_14px_-4px_rgba(245,158,11,0.45)]',
    hoverBorder: 'hover:border-amber-500/40 dark:hover:border-amber-400/40',
  },
  {
    href: '/student/ai-assistant',
    label: 'Trợ lý AI',
    subtitle: 'Gợi mở từng bước',
    icon: Bot,
    iconBg:
      'bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-[0_6px_14px_-4px_rgba(14,165,233,0.45)]',
    hoverBorder: 'hover:border-sky-500/40 dark:hover:border-sky-400/40',
  },
] as const;

const TOPIC_THEMES = [
  {
    icon: Compass,
    banner:
      'from-blue-600/[0.09] via-sky-500/[0.05] to-transparent dark:from-blue-500/20 dark:via-sky-500/10',
    iconCls: 'bg-blue-600 text-white shadow-sm shadow-blue-600/30',
    accentText: 'text-blue-600 dark:text-blue-400',
    stroke: 'stroke-blue-600/25 dark:stroke-blue-400/30',
  },
  {
    icon: Layers,
    banner:
      'from-emerald-600/[0.09] via-teal-500/[0.05] to-transparent dark:from-emerald-500/20 dark:via-teal-500/10',
    iconCls: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    stroke: 'stroke-emerald-600/25 dark:stroke-emerald-400/30',
  },
  {
    icon: Target,
    banner:
      'from-sky-600/[0.09] via-cyan-500/[0.05] to-transparent dark:from-sky-500/20 dark:via-cyan-500/10',
    iconCls: 'bg-sky-600 text-white shadow-sm shadow-sky-600/30',
    accentText: 'text-sky-600 dark:text-sky-400',
    stroke: 'stroke-sky-600/25 dark:stroke-sky-400/30',
  },
  {
    icon: BookOpen,
    banner:
      'from-amber-500/[0.1] via-orange-500/[0.04] to-transparent dark:from-amber-500/20 dark:via-orange-500/10',
    iconCls: 'bg-amber-500 text-white shadow-sm shadow-amber-500/30',
    accentText: 'text-amber-600 dark:text-amber-400',
    stroke: 'stroke-amber-600/25 dark:stroke-amber-400/30',
  },
] as const;

function TopicMathMotif({ index, strokeClass }: { index: number; strokeClass: string }) {
  const variant = index % 4;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 180 64"
      fill="none"
      className={cn('pointer-events-none absolute right-0 top-0 h-full w-40', strokeClass)}
    >
      {variant === 0 && (
        <>
          <path d="M12 46 C 42 10, 74 10, 104 40 S 152 58, 178 16" strokeWidth="1.5" />
          <path d="M24 54 C 54 22, 86 22, 116 46 S 158 54, 178 26" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx="104" cy="40" r="3" fill="currentColor" className="opacity-40" />
        </>
      )}
      {variant === 1 && (
        <>
          <path d="M36 56 Q 108 -14 176 56" strokeWidth="1.5" />
          <line x1="20" y1="42" x2="174" y2="42" strokeWidth="1" strokeDasharray="3 3" />
          <line x1="106" y1="8" x2="106" y2="58" strokeWidth="1" strokeDasharray="3 3" />
        </>
      )}
      {variant === 2 && (
        <>
          <circle cx="136" cy="34" r="14" strokeWidth="1.25" />
          <circle cx="136" cy="34" r="26" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx="136" cy="34" r="38" strokeWidth="0.9" opacity="0.6" />
        </>
      )}
      {variant === 3 && (
        <>
          <polygon points="128,10 162,24 148,54 114,40" strokeWidth="1.25" />
          <line x1="128" y1="10" x2="148" y2="54" strokeWidth="1" strokeDasharray="3 3" />
          <line x1="162" y1="24" x2="114" y2="40" strokeWidth="1" strokeDasharray="3 3" />
        </>
      )}
    </svg>
  );
}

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
  const scored = history.filter((h) => h.score !== null).map((h) => h.score!);
  const avgScoreNum =
    scored.length > 0 ? scored.reduce((a, b) => a + b, 0) / scored.length : null;
  const avgScore = avgScoreNum !== null ? avgScoreNum.toFixed(1) : '—';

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
  const continuePercent = Math.min(100, Math.max(0, continueChapterProgress?.percent ?? 0));

  // Overall accuracy across every answered question (all grades/chapters), from
  // the per-difficulty breakdown: weighted by how many questions each level had.
  const difficultyRows = stats.data?.strengthsWeaknesses.byDifficulty ?? [];
  const answeredTotal = difficultyRows.reduce((sum, r) => sum + r.total, 0);
  const answeredCorrect = difficultyRows.reduce(
    (sum, r) => sum + Math.round((r.correctRate / 100) * r.total),
    0,
  );
  const accuracyPercent = answeredTotal > 0 ? Math.round((answeredCorrect / answeredTotal) * 100) : null;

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
  const dueLoading =
    classes.isLoading ||
    assignmentQueries.some((q) => q.isLoading) ||
    examQueries.some((q) => q.isLoading);

  const classById = new Map(approvedClasses.map((c) => [c.id, c]));
  // Only tasks whose deadline is still in the future belong on a "việc cần
  // làm" widget — an assignment/exam past its dueDate/endTime is no longer
  // actionable (the backend already rejects late start/submit unless
  // allowLateSubmit), so it shouldn't linger here looking urgent.
  const notExpired = (iso: string) => new Date(iso).getTime() > Date.now();
  const dueAll = [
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
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  const dueSoon = dueAll.slice(0, 4);

  // Live numbers shown as a pill on the quick-link cards (undefined = no pill).
  const quickBadge: Record<string, string | undefined> = {
    '/student/lessons': continueLearning.data ? `${continuePercent}% chương` : undefined,
    '/student/exams': dueAll.length > 0 ? `${dueAll.length} đang mở` : undefined,
    '/student/achievements': gamification.data?.currentStreak
      ? `${gamification.data.currentStreak} ngày liền`
      : undefined,
  };

  const firstClass = approvedClasses[0];
  const ringRadius = 15.9155;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - continuePercent / 100);

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      {/* Row 1: Editorial Welcome Header + Streak Medallion */}
      <header className="landing-enter flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <div className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-muted">
            <Calendar className="h-3.5 w-3.5 text-accent-ink" />
            <span suppressHydrationWarning>{formattedTodayVi()}</span>
          </div>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold leading-tight tracking-[-0.03em] text-ink md:text-[32px]">
            <span suppressHydrationWarning>
              Chào {timeOfDayGreeting()}, {user?.fullName ?? user?.email}!
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element -- animated GIF; next/image would need unoptimized to keep it moving, plain <img> is simpler here */}
            <img src="/hi.gif" alt="" className="h-9 w-9 shrink-0 -translate-y-1 md:h-11 md:w-11 md:-translate-y-1.5" />
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Hôm nay là một ngày tuyệt vời để chinh phục Toán học.
          </p>
        </div>

        {gamification.data && gamification.data.currentStreak > 0 && (
          <div className="inline-flex shrink-0 items-center gap-3 rounded-2xl border border-amber-500/25 bg-gradient-to-r from-amber-50 via-orange-50/70 to-white px-4 py-2.5 shadow-[0_6px_18px_-10px_rgba(245,158,11,0.35)] dark:border-amber-400/20 dark:from-amber-500/15 dark:via-orange-500/10 dark:to-slate-900/90 dark:shadow-none">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm shadow-orange-500/30">
              <Flame className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <div className="text-base font-extrabold tracking-tight text-amber-950 tabular-nums dark:text-amber-200">
                {gamification.data.currentStreak} ngày
              </div>
              <div className="text-[11px] font-medium text-amber-700/85 dark:text-amber-300/80">
                Chuỗi học liên tiếp
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Row 2: 3-Column KPI Strip */}
      <div
        className="landing-enter grid grid-cols-3 gap-2.5 sm:gap-4 md:gap-5"
        style={{ animationDelay: '60ms' }}
      >
        <StatTile
          icon={Target}
          label="Tỉ lệ đúng"
          value={accuracyPercent ?? '—'}
          unit={accuracyPercent !== null ? '%' : undefined}
          caption={
            answeredTotal > 0
              ? `${answeredCorrect}/${answeredTotal} câu đã trả lời`
              : 'Chưa trả lời câu nào'
          }
          tint="blue"
          progressPercent={accuracyPercent ?? undefined}
          loading={stats.isLoading}
        />
        <StatTile
          icon={CheckCircle2}
          label="Đã làm"
          value={history.length}
          unit="bài"
          caption="Bài luyện & kiểm tra"
          tint="emerald"
          progressPercent={Math.min(100, history.length * 5)}
          loading={stats.isLoading}
        />
        <StatTile
          icon={Star}
          label="Điểm TB"
          value={avgScore}
          unit="/ 10"
          caption="Trung bình các bài chấm"
          tint="amber"
          progressPercent={avgScoreNum !== null ? avgScoreNum * 10 : undefined}
          loading={stats.isLoading}
        />
      </div>

      {/* Row 3: Asymmetric 8 / 4 Workspace Split */}
      <div
        className="landing-enter grid grid-cols-1 items-start gap-6 md:gap-7 lg:grid-cols-12"
        style={{ animationDelay: '120ms' }}
      >
        {/* Left Main Column (8 cols) */}
        <div className="flex flex-col gap-6 md:gap-8 lg:col-span-8">
          {/* Hero Anchor Card: Continue Learning */}
          {continueLearning.data && (
            <section>
              <div className="mb-3 flex items-center justify-between md:mb-3.5">
                <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-[-0.015em] text-ink md:text-base">
                  <PlayCircle className="h-[18px] w-[18px] text-accent-ink" />
                  Đang học dở dang
                </h2>
                <span className="font-mono text-[11px] font-medium text-muted tabular-nums">
                  Tiến độ chương · {continuePercent}%
                </span>
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-blue-200/80 bg-gradient-to-br from-white via-blue-50/40 to-sky-50/80 p-6 text-ink shadow-[0_1px_2px_rgba(15,23,42,0.04),0_16px_34px_-18px_rgba(37,99,235,0.22)] dark:border-blue-500/25 dark:from-[#111c34] dark:via-[#0f172a] dark:to-[#0f172a] dark:shadow-none sm:p-7 md:p-8">
                {/* Quiet top cobalt accent hairline */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-blue-600 via-sky-400 to-transparent"
                />
                {/* Soft daylight top-right sky glow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-sky-400/15 blur-3xl dark:bg-blue-500/15"
                />

                {/* Subtle mathematical coordinate & curve engraving */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 360 180"
                  fill="none"
                  className="pointer-events-none absolute bottom-0 right-0 h-44 w-80 text-blue-600/[0.085] dark:text-sky-300/[0.09]"
                >
                  <line x1="20" y1="140" x2="350" y2="140" stroke="currentColor" strokeWidth="1" />
                  <line x1="240" y1="10" x2="240" y2="170" stroke="currentColor" strokeWidth="1" />
                  <path
                    d="M20 148 C 90 148, 130 34, 210 74 S 310 132, 355 24"
                    stroke="currentColor"
                    strokeWidth="1.75"
                  />
                  <path
                    d="M20 120 C 110 160, 170 46, 255 96 S 320 90, 355 52"
                    stroke="currentColor"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />
                  <circle cx="210" cy="74" r="4" fill="currentColor" className="opacity-70" />
                </svg>

                <div className="relative z-10 flex flex-col items-center gap-6 sm:flex-row md:gap-8">
                  {/* Precision Dual-Layer Progress Gauge */}
                  <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-white/80 shadow-[0_6px_20px_-10px_rgba(37,99,235,0.28)] ring-1 ring-blue-100/90 dark:bg-slate-900/70 dark:shadow-none dark:ring-slate-800 sm:h-28 sm:w-28">
                    <svg className="h-full w-full -rotate-90 p-1" viewBox="0 0 36 36" aria-hidden="true">
                      <defs>
                        <linearGradient id="continueRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#0ea5e9" />
                          <stop offset="100%" stopColor="#2563eb" />
                        </linearGradient>
                      </defs>
                      <circle
                        cx="18"
                        cy="18"
                        r={ringRadius}
                        fill="none"
                        className="stroke-blue-100 dark:stroke-slate-800"
                        strokeWidth="2.8"
                      />
                      <circle
                        cx="18"
                        cy="18"
                        r={ringRadius}
                        fill="none"
                        stroke="url(#continueRingGrad)"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className="transition-[stroke-dashoffset] duration-700 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-xl font-extrabold leading-none tracking-tight text-ink tabular-nums sm:text-2xl">
                        {continuePercent}%
                      </span>
                      <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">
                        Tiến độ
                      </span>
                    </div>
                  </div>

                  {/* Lesson Info & Actions */}
                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    {(continueGradeName || continueLearning.data.chapterName) && (
                      <div className="mb-2.5 inline-flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full bg-blue-600/10 px-3 py-1 text-[11px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-600/15 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/25 sm:justify-start">
                        {continueGradeName && <span>{continueGradeName}</span>}
                        {continueGradeName && continueLearning.data.chapterName && (
                          <ChevronRight className="h-3 w-3 shrink-0 opacity-60" />
                        )}
                        {continueLearning.data.chapterName && (
                          <span className="truncate">{continueLearning.data.chapterName}</span>
                        )}
                      </div>
                    )}

                    <h3 className="text-xl font-extrabold leading-snug tracking-[-0.025em] text-ink md:text-2xl">
                      {continueLearning.data.lessonTitle}
                    </h3>

                    <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                      <Link
                        href={`/student/lessons/${continueLearning.data.gradeId}/l/${continueLearning.data.lessonId}/${continueLearning.data.part}`}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_18px_-6px_rgba(37,99,235,0.5)] transition-all hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 dark:bg-blue-500 dark:hover:bg-blue-400 sm:flex-none"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Học tiếp ngay
                      </Link>
                      <Link
                        href={`/student/lessons/${continueLearning.data.gradeId}`}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white/90 px-5 py-2.5 text-sm font-semibold text-ink shadow-sm transition-colors hover:border-blue-300 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 dark:border-slate-700 dark:bg-slate-800/80 dark:hover:border-slate-600 dark:hover:bg-slate-800 sm:flex-none"
                      >
                        Xem toàn bộ chương
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* 4 Quick Action Cards */}
          <section aria-label="Lối tắt nhanh">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {QUICK_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    CARD_SURFACE,
                    link.hoverBorder,
                    'group relative flex flex-col items-center px-3.5 py-4 text-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-14px_rgba(15,23,42,0.16)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 sm:px-4 sm:py-5',
                  )}
                >
                  {quickBadge[link.href] && (
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold tabular-nums text-accent-ink">
                      {quickBadge[link.href]}
                    </span>
                  )}
                  <ArrowUpRight className="absolute right-3 top-3 h-3.5 w-3.5 text-muted/0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-muted/70" />
                  <span
                    className={cn(
                      'flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105',
                      link.iconBg,
                    )}
                  >
                    <link.icon className="h-5 w-5" />
                  </span>
                  <span className="mt-3 text-sm font-bold tracking-[-0.015em] text-ink">
                    {link.label}
                  </span>
                  <span className="mt-0.5 line-clamp-1 text-[11px] font-medium text-muted">
                    {link.subtitle}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* Advanced Topic Groups */}
          {(topicGroups.data?.length ?? 0) > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between md:mb-3.5">
                <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-[-0.015em] text-ink md:text-base">
                  <Layers className="h-[18px] w-[18px] text-accent-ink" />
                  Chuyên đề nâng cao
                </h2>
                <Link
                  href={fallbackGradeId ? `/student/lessons/${fallbackGradeId}` : '/student/lessons'}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent-ink hover:underline"
                >
                  Tất cả
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="hide-scrollbar flex snap-x gap-3.5 overflow-x-auto pb-2">
                {topicGroups.data!.slice(0, 4).map((group, idx) => {
                  const theme = TOPIC_THEMES[idx % TOPIC_THEMES.length];
                  const TopicIcon = theme.icon;
                  return (
                    <Link
                      key={group.id}
                      href={
                        fallbackGradeId ? `/student/lessons/${fallbackGradeId}` : '/student/lessons'
                      }
                      className={cn(
                        CARD_SURFACE,
                        'group flex min-w-[232px] max-w-[264px] shrink-0 snap-start flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300/90 hover:shadow-[0_14px_28px_-14px_rgba(15,23,42,0.16)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:hover:border-slate-700',
                      )}
                    >
                      {/* Bespoke geometric math art header */}
                      <div
                        className={cn(
                          'relative flex h-16 items-center justify-between border-b border-line bg-gradient-to-br px-4',
                          theme.banner,
                        )}
                      >
                        <TopicMathMotif index={idx} strokeClass={theme.stroke} />
                        <span
                          className={cn(
                            'relative z-10 flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105',
                            theme.iconCls,
                          )}
                        >
                          <TopicIcon className="h-4 w-4" />
                        </span>
                        <span className="relative z-10 rounded-md bg-card/85 px-2 py-0.5 font-mono text-[10px] font-semibold text-muted ring-1 ring-inset ring-line backdrop-blur-sm">
                          0{idx + 1}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-4">
                        <h4 className="line-clamp-2 text-[15px] font-bold leading-snug tracking-[-0.015em] text-ink">
                          {group.name ?? `Chuyên đề #${group.id}`}
                        </h4>
                        <div
                          className={cn(
                            'mt-4 inline-flex items-center gap-1.5 text-xs font-semibold',
                            theme.accentText,
                          )}
                        >
                          <span>Khám phá chuyên đề</span>
                          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right Sidebar Column (4 cols) */}
        <div className="flex flex-col gap-6 lg:col-span-4">
          {/* Due Soon / Todo Panel */}
          <section className={cn(CARD_SURFACE, 'overflow-hidden')}>
            <div className="flex items-center justify-between border-b border-line bg-bg2/60 px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-bold tracking-[-0.01em] text-ink">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                  <AlarmClock className="h-3.5 w-3.5" />
                </span>
                Việc cần làm
              </h2>
              {dueSoon.length > 0 && (
                <span className="rounded-full bg-rose-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-rose-600 ring-1 ring-inset ring-rose-500/20 dark:text-rose-400">
                  {dueSoon.length} bài
                </span>
              )}
            </div>

            {dueLoading ? (
              <div className="space-y-3 p-4">
                <div className="h-14 animate-pulse rounded-xl bg-bg2" />
                <div className="h-14 animate-pulse rounded-xl bg-bg2" />
              </div>
            ) : dueSoon.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-5 py-9 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <p className="mt-3 text-sm font-bold text-ink">Không có bài sắp đến hạn</p>
                <p className="mt-1 max-w-[220px] text-xs leading-relaxed text-muted">
                  Bạn đang giữ nhịp học rất tốt — hãy thử luyện thêm một đề mới.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-line">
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
                      className="group relative flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-bg2/70 focus-visible:bg-bg2/80 focus-visible:outline-none"
                    >
                      {/* Semantic urgency bar — reserved strictly for deadline status */}
                      <span
                        aria-hidden="true"
                        className={cn(
                          'mt-1 h-9 w-1 shrink-0 rounded-full',
                          due.danger ? 'bg-rose-500' : 'bg-amber-400',
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className="line-clamp-2 text-sm font-bold leading-snug text-ink transition-colors group-hover:text-accent-ink">
                          {item.title}
                        </h4>
                        {item.classInfo && (
                          <p className="mt-0.5 truncate text-xs text-muted">
                            {item.classInfo.name} · {item.classInfo.subject}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md border border-line bg-bg2/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
                            {item.kind === 'assignment' ? 'Bài tập' : 'Đề thi'}
                          </span>
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
                              due.danger
                                ? 'bg-rose-50 text-rose-700 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20'
                                : 'bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20',
                            )}
                          >
                            {due.text}
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted/45 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-accent-ink" />
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Data-Driven Podium Leaderboard */}
          <section className={cn(CARD_SURFACE, 'overflow-hidden')}>
            <div className="flex items-center justify-between gap-2 border-b border-line bg-bg2/60 px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-bold tracking-[-0.01em] text-ink">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Medal className="h-3.5 w-3.5" />
                </span>
                Bảng xếp hạng
              </h2>
              {firstClass && (
                <span className="max-w-[140px] truncate rounded-full border border-line bg-card px-2.5 py-0.5 text-[11px] font-semibold text-muted">
                  {firstClass.name}
                </span>
              )}
            </div>

            {leaderboard.isLoading ? (
              <div className="space-y-2 p-3">
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="h-12 animate-pulse rounded-xl bg-bg2" />
                ))}
              </div>
            ) : !leaderboard.data || leaderboard.data.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">Chưa có dữ liệu xếp hạng.</p>
            ) : (
              <div className="space-y-1.5 p-3">
                {leaderboard.data.slice(0, 5).map((entry, i) => {
                  const isMe = entry.studentId === user?.id;
                  const scorePct = Math.min(100, Math.max(6, (entry.averageScore / 10) * 100));

                  const rankBadge =
                    i === 0 ? (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm shadow-amber-500/30">
                        <Crown className="h-3.5 w-3.5" />
                      </span>
                    ) : i === 1 ? (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-200 font-mono text-xs font-extrabold text-slate-700 tabular-nums dark:bg-slate-700 dark:text-slate-200">
                        2
                      </span>
                    ) : i === 2 ? (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-orange-100 font-mono text-xs font-extrabold text-orange-700 tabular-nums dark:bg-orange-500/20 dark:text-orange-300">
                        3
                      </span>
                    ) : (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center font-mono text-xs font-bold text-muted tabular-nums">
                        {i + 1}
                      </span>
                    );

                  return (
                    <div
                      key={entry.studentId}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-colors',
                        isMe
                          ? 'bg-blue-50/95 ring-1 ring-inset ring-blue-600/25 dark:bg-blue-500/15 dark:ring-blue-400/30'
                          : i === 0
                            ? 'bg-amber-50/60 ring-1 ring-inset ring-amber-500/15 dark:bg-amber-500/[0.08] dark:ring-amber-400/15'
                            : 'hover:bg-bg2/70',
                      )}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        {rankBadge}
                        <span
                          className={cn(
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                            isMe
                              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30 dark:bg-blue-500'
                              : i === 0
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                                : 'bg-bg2 text-muted ring-1 ring-inset ring-line',
                          )}
                        >
                          {(entry.fullName ?? '?').charAt(0).toUpperCase()}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[13px] font-bold text-ink">
                              {entry.fullName ?? 'Học sinh'}
                            </span>
                            {isMe && (
                              <span className="shrink-0 rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                                Bạn
                              </span>
                            )}
                          </div>
                          {/* Relative mastery bar */}
                          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-bg2">
                            <div
                              className={cn(
                                'h-full rounded-full',
                                isMe
                                  ? 'bg-blue-600 dark:bg-blue-400'
                                  : i === 0
                                    ? 'bg-amber-500'
                                    : 'bg-slate-400/60 dark:bg-slate-500',
                              )}
                              style={{ width: `${scorePct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <span
                          className={cn(
                            'font-mono text-xs font-extrabold tabular-nums',
                            isMe
                              ? 'text-blue-700 dark:text-blue-300'
                              : i === 0
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-ink',
                          )}
                        >
                          {entry.averageScore.toFixed(1)}
                        </span>
                        <span className="ml-0.5 font-mono text-[10px] text-muted">pt</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {firstClass && (
              <Link
                href={`/student/classes/${firstClass.id}`}
                className="flex items-center justify-center gap-1.5 border-t border-line py-3 text-xs font-semibold text-accent-ink transition-colors hover:bg-bg2/70"
              >
                <span>Xem chi tiết lớp</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
