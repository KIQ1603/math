'use client';

import type {
  Chapter,
  ContinueLearningInfo,
  Grade,
  StatisticsBundle,
  TextbookSet,
  TopicGroup,
} from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { Box, ChevronLeft, ChevronRight, Route } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ChapterAccordionItem,
  TopicGroupAccordionItem,
} from '@/components/shared/curriculum-accordion';
import { apiClient } from '@/lib/api-client';
import { useSessionState } from '@/lib/use-session-state';
import { cn } from '@/lib/utils';

type TabKey = { kind: 'textbook-set'; id: number } | { kind: 'chuyen-de' };

function tabKeyEquals(a: TabKey, b: TabKey) {
  if (a.kind !== b.kind) return false;
  return a.kind === 'textbook-set' && b.kind === 'textbook-set' ? a.id === b.id : true;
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
      return { completed: acc.completed + (p?.completed ?? 0), total: acc.total + (p?.total ?? 0) };
    },
    { completed: 0, total: 0 },
  );
  const gradePercent =
    gradeStats && gradeStats.total > 0
      ? Math.round((gradeStats.completed / gradeStats.total) * 100)
      : 0;

  return (
    <div className="flex max-w-5xl flex-col gap-6">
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
                  Tổng bài học
                </div>
                <div className="text-xl font-black text-ink">{gradeStats.total} bài</div>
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
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-ink text-white shadow-md">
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
                  <div className="h-1.5 flex-1 rounded-full bg-bg2">
                    <div
                      className="h-1.5 rounded-full bg-accent"
                      style={{ width: `${continueChapterProgress.percent}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-accent-ink">
                    {continueChapterProgress.percent}%
                  </span>
                </div>
              )}
            </div>
          </div>
          <span className="relative flex shrink-0 items-center gap-1.5 rounded-xl bg-ink px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors group-hover:bg-ink/85">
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
          {chapters.isLoading && <p className="text-sm text-muted">Đang tải...</p>}
          {chapters.data?.length === 0 && <p className="text-sm text-muted">Chưa có chương nào.</p>}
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
  );
}
