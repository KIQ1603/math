'use client';

import type {
  Chapter,
  ContinueLearningInfo,
  GamificationProfile,
  Grade,
  StatisticsBundle,
  TextbookSet,
  TopicGroup,
} from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  Bookmark,
  Bot,
  Box,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Flame,
  PenLine,
  Route,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ChapterAccordionItem,
  TopicGroupAccordionItem,
} from '@/components/shared/curriculum-accordion';
import { apiClient } from '@/lib/api-client';
import { useSessionState } from '@/lib/use-session-state';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

type TabKey = { kind: 'textbook-set'; id: number } | { kind: 'chuyen-de' };

function tabKeyEquals(a: TabKey, b: TabKey) {
  if (a.kind !== b.kind) return false;
  return a.kind === 'textbook-set' && b.kind === 'textbook-set' ? a.id === b.id : true;
}

const DIFFICULTY_LABEL: Record<string, string> = {
  nhan_biet: 'Nhận biết',
  thong_hieu: 'Thông hiểu',
  van_dung: 'Vận dụng',
  van_dung_cao: 'Vận dụng cao',
};

const HISTORY_TYPE_LABEL: Record<string, string> = {
  practice: 'Luyện tập',
  assignment: 'Bài tập',
  exam: 'Đề thi',
};
const HISTORY_TYPE_ICON = {
  practice: PenLine,
  assignment: ClipboardList,
  exam: Award,
} as const;
const HISTORY_TYPE_TINT: Record<string, string> = {
  practice: 'bg-purple-50 text-purple-600 dark:bg-purple-500/10 dark:text-purple-400',
  assignment: 'bg-slate-100 text-slate-600 dark:bg-slate-500/10 dark:text-slate-400',
  exam: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400',
};
function historyHref(item: { type: 'practice' | 'assignment' | 'exam'; id: number }) {
  if (item.type === 'exam') return `/student/exams/review/${item.id}`;
  if (item.type === 'assignment') return `/student/assignments/review/${item.id}`;
  return `/student/practice/review/${item.id}`;
}

export default function StudentGradeCurriculumPage() {
  const params = useParams<{ gradeId: string }>();
  const gradeId = Number(params.gradeId);
  const [activeTab, setActiveTab] = useSessionState<TabKey | null>(
    `mv:acc:grade-tab:${gradeId}`,
    null,
  );

  const grades = useQuery({
    queryKey: ['grades'],
    queryFn: () => apiClient.get<Grade[]>('/grades'),
  });
  const grade = grades.data?.find((g) => g.id === gradeId);

  const textbookSets = useQuery({
    queryKey: ['textbook-sets', gradeId],
    queryFn: () => apiClient.get<TextbookSet[]>(`/textbook-sets?gradeId=${gradeId}`),
  });

  const topicGroups = useQuery({
    queryKey: ['topic-groups'],
    queryFn: () => apiClient.get<TopicGroup[]>('/topic-groups'),
  });

  const statistics = useQuery({
    queryKey: ['statistics', 'me'],
    queryFn: () => apiClient.get<StatisticsBundle>('/statistics/me'),
  });
  const gamification = useQuery({
    queryKey: ['gamification', 'me'],
    queryFn: () => apiClient.get<GamificationProfile>('/gamification/me'),
  });
  const progressByParent = new Map(
    statistics.data?.lessonProgress.byParent.map((p) => [`${p.parentType}:${p.parentId}`, p]) ?? [],
  );

  const continueLearning = useQuery({
    queryKey: ['lessons', 'continue', gradeId],
    queryFn: () =>
      apiClient.get<ContinueLearningInfo | null>(`/lessons/continue?gradeId=${gradeId}`),
  });
  const continueChapterProgress = continueLearning.data
    ? progressByParent.get(`chapter:${continueLearning.data.chapterId}`)
    : undefined;

  const tabs: { key: TabKey; label: string }[] = [
    ...(textbookSets.data?.map((ts) => ({
      key: { kind: 'textbook-set' as const, id: ts.id },
      label: ts.name ?? `Chương trình #${ts.id}`,
    })) ?? []),
    ...(topicGroups.data && topicGroups.data.length > 0
      ? [{ key: { kind: 'chuyen-de' as const }, label: 'Chuyên đề' }]
      : []),
  ];

  const currentTab = activeTab ?? tabs[0]?.key ?? null;

  const chapters = useQuery({
    queryKey: ['chapters', currentTab?.kind === 'textbook-set' ? currentTab.id : null],
    queryFn: () =>
      apiClient.get<Chapter[]>(
        `/chapters?textbookSetId=${currentTab && currentTab.kind === 'textbook-set' ? currentTab.id : ''}`,
      ),
    enabled: currentTab?.kind === 'textbook-set',
  });

  const gradeStats = chapters.data?.reduce(
    (acc, c) => {
      const p = progressByParent.get(`chapter:${c.id}`);
      return {
        completed: acc.completed + (p?.completed ?? 0),
        total: acc.total + (p?.total ?? 0),
      };
    },
    { completed: 0, total: 0 },
  );
  const gradePercent =
    gradeStats && gradeStats.total > 0
      ? Math.round((gradeStats.completed / gradeStats.total) * 100)
      : 0;

  const byDifficulty =
    statistics.data?.strengthsWeaknesses.byDifficulty.filter((d) => d.total > 0) ?? [];
  const recentHistory = statistics.data?.history.slice(0, 4) ?? [];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <Link
          href="/student/lessons"
          className="flex items-center gap-1 text-sm text-muted hover:text-ink"
        >
          <ChevronLeft className="h-4 w-4" /> Bài học
        </Link>

        <div className="relative overflow-hidden rounded-2xl border border-line bg-card p-6 shadow-sm md:rounded-3xl md:p-10">
          <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-accent/5 md:h-64 md:w-64" />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent text-white shadow-md shadow-accent/20">
                <Box className="h-7 w-7" />
              </span>
              <div>
                <span className="inline-block rounded bg-accent/10 px-2 py-0.5 text-xs font-bold text-accent-ink">
                  Khóa học cốt lõi
                </span>
                <h1 className="mt-1 text-xl font-extrabold text-ink md:text-2xl">
                  {grade?.name ?? `Lớp #${gradeId}`}
                </h1>
              </div>
            </div>
            {currentTab?.kind === 'textbook-set' && gradeStats && gradeStats.total > 0 && (
              <div className="flex gap-6 rounded-xl bg-bg2 p-4 md:rounded-2xl">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-muted">
                    Tiến độ chung
                  </div>
                  <div className="text-xl font-black text-accent-ink">{gradePercent}%</div>
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-muted">
                    Tổng nội dung
                  </div>
                  <div className="text-xl font-black text-ink">{gradeStats.total} phần</div>
                </div>
              </div>
            )}
          </div>
        </div>

        {continueLearning.data && (
          <Link
            href={`/student/lessons/${gradeId}/l/${continueLearning.data.lessonId}/${continueLearning.data.part}`}
            className="group relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-line bg-card p-5 shadow-sm transition-shadow hover:shadow-md sm:flex-row sm:items-center sm:justify-between md:p-6"
          >
            <div className="pointer-events-none absolute -right-6 -top-6 h-40 w-40 rounded-bl-full bg-accent/5" />
            <div className="relative flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-ink text-white shadow-md dark:text-bg">
                <Route className="h-6 w-6" />
              </span>
              <div>
                <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-accent-ink">
                  Gần đây nhất
                </div>
                {continueLearning.data.chapterName && (
                  <p className="text-xs text-muted">{continueLearning.data.chapterName}</p>
                )}
                <p className="text-sm text-ink">
                  Bạn đang dừng lại ở{' '}
                  <span className="font-bold">{continueLearning.data.lessonTitle}</span>
                </p>
                {continueChapterProgress && continueChapterProgress.total > 0 && (
                  <div className="mt-2 flex max-w-xs items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full border border-line bg-bg2">
                      <div
                        className="h-1.5 rounded-full bg-accent"
                        style={{
                          width: `${continueChapterProgress.percent}%`,
                        }}
                      />
                    </div>
                    <span className="text-xs font-bold text-accent-ink">
                      {continueChapterProgress.percent}%
                    </span>
                  </div>
                )}
              </div>
            </div>
            <span className="relative flex shrink-0 items-center gap-1.5 rounded-xl bg-ink px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors group-hover:bg-ink/85 dark:text-bg">
              Tiếp tục học <ChevronRight className="h-4 w-4" />
            </span>
          </Link>
        )}

        {tabs.length === 0 && !textbookSets.isLoading && !topicGroups.isLoading && (
          <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
            Chưa có chương trình học nào được thiết lập cho lớp này.
          </p>
        )}

        {tabs.length > 0 && (
          <div className="flex w-max max-w-full gap-1 overflow-x-auto rounded-xl bg-bg2 p-1.5 shadow-inner">
            {tabs.map((tab) => {
              const active = currentTab && tabKeyEquals(tab.key, currentTab);
              return (
                <button
                  key={tab.label + (tab.key.kind === 'textbook-set' ? tab.key.id : 'cd')}
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    'whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-bold transition-colors',
                    active ? 'bg-card text-accent-ink shadow-sm' : 'text-muted hover:text-ink',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {currentTab?.kind === 'textbook-set' && (
          <div className="flex flex-col gap-4">
            {chapters.isLoading && <Loader />}
            {chapters.data?.length === 0 && (
              <p className="text-sm text-muted">Chưa có chương nào.</p>
            )}
            {chapters.data?.map((chapter, i) => (
              <ChapterAccordionItem
                key={chapter.id}
                gradeId={gradeId}
                chapter={chapter}
                defaultOpen={i === 0}
                progress={progressByParent.get(`chapter:${chapter.id}`)}
              />
            ))}
          </div>
        )}

        {currentTab?.kind === 'chuyen-de' && (
          <div className="flex flex-col gap-4">
            {topicGroups.data?.length === 0 && (
              <p className="text-sm text-muted">Chưa có chuyên đề nào.</p>
            )}
            {topicGroups.data?.map((group, i) => (
              <TopicGroupAccordionItem
                key={group.id}
                gradeId={gradeId}
                group={group}
                defaultOpen={i === 0}
              />
            ))}
          </div>
        )}
      </div>

      {/* Sidebar — study-insight widgets built from data this page already
          fetches (statistics.me), so the wider layout's right column isn't
          just decorative filler. Hidden below lg since there isn't room. */}
      <aside className="hidden w-80 shrink-0 flex-col gap-5 lg:sticky lg:top-28 lg:flex">
        {currentTab?.kind === 'textbook-set' && gradeStats && gradeStats.total > 0 && (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-card p-6 text-center shadow-sm">
            <div className="relative h-24 w-24">
              {/* SVG stroke ring, not a filled conic-gradient disc — same
                  technique as the dashboard's "Đang học dở dang" ring, just
                  with a thicker stroke. The middle stays empty (no fill),
                  only the % text sits there. */}
              <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                <path
                  className="text-bg2"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="text-accent"
                  strokeDasharray={`${gradePercent}, 100`}
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xl font-black text-ink">{gradePercent}%</span>
              </div>
            </div>
            <div>
              <p className="text-sm font-bold text-ink">Tiến độ chương trình này</p>
              <p className="text-xs text-muted">
                Đã hoàn thành {gradeStats.completed}/{gradeStats.total} phần
              </p>
            </div>
          </div>
        )}

        {byDifficulty.length > 0 && (
          <div className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-accent" />
              <h2 className="text-sm font-bold text-ink">Điểm mạnh / yếu</h2>
            </div>
            <div className="flex flex-col gap-3">
              {byDifficulty.map((d) => (
                <div key={d.difficultyLevelId} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">
                      {(d.code && DIFFICULTY_LABEL[d.code]) ?? d.name ?? 'Khác'}
                    </span>
                    <span className="font-bold text-muted">{Math.round(d.correctRate)}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full border border-line bg-bg2">
                    <div
                      className={cn(
                        'h-1.5 rounded-full',
                        d.correctRate >= 80
                          ? 'bg-emerald-500'
                          : d.correctRate >= 50
                            ? 'bg-accent'
                            : 'bg-red-500',
                      )}
                      style={{ width: `${Math.round(d.correctRate)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {recentHistory.length > 0 && (
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5 shadow-sm">
            <h2 className="text-sm font-bold text-ink">Hoạt động gần đây</h2>
            <div className="flex flex-col gap-2">
              {recentHistory.map((item) => {
                const Icon = HISTORY_TYPE_ICON[item.type];
                return (
                  <Link
                    key={`${item.type}-${item.id}`}
                    href={historyHref(item)}
                    className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-bg2"
                  >
                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                        HISTORY_TYPE_TINT[item.type],
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-ink">{item.title}</p>
                      <p className="flex items-center gap-1 text-[11px] text-muted">
                        {HISTORY_TYPE_LABEL[item.type]}
                        {item.score !== null && (
                          <>
                            <span className="mx-0.5 h-0.5 w-0.5 rounded-full bg-muted" />
                            <CheckCircle2 className="h-3 w-3" /> {item.score}/10
                          </>
                        )}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
            <Link
              href="/student/history"
              className="flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold text-accent-ink hover:bg-bg2"
            >
              Xem tất cả <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {gamification.data && (
          <div className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" />
              <h2 className="text-sm font-bold text-ink">Động lực học tập</h2>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-100 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
                  <Flame className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-black text-ink">{gamification.data.currentStreak} ngày</p>
                  <p className="text-[11px] text-muted">Streak liên tục</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/10 text-accent-ink">
                  <Trophy className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-black text-ink">{gamification.data.badges.length}</p>
                  <p className="text-[11px] text-muted">Huy hiệu</p>
                </div>
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-muted">Tổng EXP</span>
                <span className="font-bold text-accent-ink">{gamification.data.expTotal}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full border border-line bg-bg2">
                <div
                  className="h-1.5 rounded-full bg-gradient-to-r from-accent to-accent2"
                  style={{ width: `${Math.min(100, (gamification.data.expTotal % 500) / 5)}%` }}
                />
              </div>
            </div>
            <Link
              href="/student/achievements"
              className="flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold text-accent-ink hover:bg-bg2"
            >
              Xem thành tích <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        <div className="flex flex-col gap-2 rounded-2xl border border-line bg-card p-5 shadow-sm">
          <h2 className="mb-1 text-sm font-bold text-ink">Lối tắt</h2>
          <Link
            href="/student/bookmarks"
            className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-bg2"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-500/10 dark:text-purple-400">
              <Bookmark className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold text-ink">Bài học đã lưu</span>
          </Link>
          <Link
            href="/student/exams"
            className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-bg2"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
              <Award className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold text-ink">Đề thi</span>
          </Link>
          <Link
            href="/student/ai-assistant"
            className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-bg2"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Bot className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold text-ink">Trợ lý AI</span>
          </Link>
        </div>
      </aside>
    </div>
  );
}
