'use client';

import type {
  Chapter,
  LessonContentBlock,
  LessonProgress,
  LessonProgressByParent,
  LessonSummary,
  PaginatedResult,
  Topic,
  TopicGroup,
} from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, ChevronRight, FolderOpen, PlayCircle } from 'lucide-react';
import { LessonPartsMenu } from '@/components/shared/lesson-parts-menu';
import { apiClient } from '@/lib/api-client';
import { useSessionState } from '@/lib/use-session-state';
import { cn } from '@/lib/utils';

function LessonAccordionItem({ gradeId, lesson }: { gradeId: number; lesson: LessonSummary }) {
  const [open, setOpen] = useSessionState(`mv:acc:lesson:${lesson.id}`, false);

  const progress = useQuery({
    queryKey: ['lessons', lesson.id, 'progress'],
    queryFn: () => apiClient.get<LessonProgress | null>(`/lessons/${lesson.id}/progress`),
  });
  const partsProgress = useQuery({
    queryKey: ['lessons', lesson.id, 'parts', 'progress'],
    queryFn: () => apiClient.get<string[]>(`/lessons/${lesson.id}/parts/progress`),
  });
  const blocks = useQuery({
    queryKey: ['lessons', lesson.id, 'content-blocks'],
    queryFn: () => apiClient.get<LessonContentBlock[]>(`/lessons/${lesson.id}/content-blocks`),
  });

  const isCompleted = progress.data?.isCompleted ?? false;
  const isInProgress = !isCompleted && (partsProgress.data?.length ?? 0) > 0;

  const blockTypeLabel = { video: 'Video', theory: 'Lý thuyết', pdf: 'PDF' } as const;
  const parts = [...new Set((blocks.data ?? []).map((b) => blockTypeLabel[b.type]))].join(' & ');
  const subtitle = isInProgress ? 'Đang học dở' : parts || 'Bài học';

  return (
    <details
      className="group overflow-hidden rounded-xl"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary
        className={cn(
          'flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-2.5 marker:content-none md:p-3 [&::-webkit-details-marker]:hidden',
          isInProgress
            ? 'border border-accent/20 bg-accent/5'
            : 'border border-transparent hover:bg-bg2',
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-3 md:gap-4">
          <span
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
              isCompleted
                ? 'bg-emerald-500/10 text-emerald-600'
                : isInProgress
                  ? 'bg-accent/15 text-accent-ink'
                  : 'bg-bg2 text-muted',
            )}
          >
            {isCompleted ? (
              <CheckCircle2 className="h-[18px] w-[18px]" />
            ) : (
              <PlayCircle className="h-[18px] w-[18px]" />
            )}
          </span>
          <span className="min-w-0 flex-1 pr-2">
            <span
              className={cn(
                'block truncate text-sm font-bold leading-snug',
                isInProgress ? 'text-accent-ink' : 'text-ink',
              )}
            >
              {lesson.title}
            </span>
            <span
              className={cn('block text-xs', isInProgress ? 'text-accent-ink/70' : 'text-muted')}
            >
              {subtitle}
            </span>
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-90" />
      </summary>
      {open && <LessonPartsMenu gradeId={gradeId} lessonId={lesson.id} />}
    </details>
  );
}

function LessonList({
  gradeId,
  parentType,
  parentId,
}: {
  gradeId: number;
  parentType: 'chapter' | 'topic';
  parentId: number;
}) {
  const lessons = useQuery({
    queryKey: ['lessons', { parentType, parentId }],
    queryFn: () =>
      apiClient.get<PaginatedResult<LessonSummary>>(
        `/lessons?parentType=${parentType}&parentId=${parentId}&limit=100`,
      ),
  });

  return (
    <div className="divide-y divide-line border-t border-line p-2">
      {lessons.isLoading && <p className="p-2 text-sm text-muted">Đang tải...</p>}
      {lessons.data?.data.length === 0 && (
        <p className="p-2 text-sm text-muted">Chưa có bài học nào.</p>
      )}
      {lessons.data?.data.map((lesson) => (
        <LessonAccordionItem key={lesson.id} gradeId={gradeId} lesson={lesson} />
      ))}
    </div>
  );
}

export function ChapterAccordionItem({
  gradeId,
  chapter,
  defaultOpen,
  progress,
}: {
  gradeId: number;
  chapter: Chapter;
  defaultOpen?: boolean;
  progress?: LessonProgressByParent;
}) {
  const [open, setOpen] = useSessionState(`mv:acc:chapter:${chapter.id}`, !!defaultOpen);
  return (
    <details
      className="group overflow-hidden rounded-2xl border border-line bg-card shadow-sm"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="flex cursor-pointer list-none flex-col gap-3 p-4 marker:content-none md:flex-row md:items-center md:justify-between [&::-webkit-details-marker]:hidden">
        <div className="min-w-0">
          <div className="truncate text-base font-bold leading-snug text-ink md:text-lg">
            {chapter.name ?? `Chương ${chapter.id}`}
          </div>
          {progress && progress.total > 0 ? (
            <div className="mt-1 flex items-center gap-1 text-xs font-medium text-muted">
              <PlayCircle className="h-3.5 w-3.5" /> {progress.total} bài học
            </div>
          ) : (
            <p className="mt-1 text-xs font-medium text-muted">Chưa bắt đầu</p>
          )}
        </div>
        <div className="flex w-full items-center justify-between gap-4 md:w-auto md:justify-end">
          {progress && progress.total > 0 && (
            <div className="flex w-full items-center gap-2 md:w-32">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line/60">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <span className="w-8 shrink-0 text-right text-xs font-bold text-accent-ink">
                {progress.percent}%
              </span>
            </div>
          )}
          <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-90" />
        </div>
      </summary>
      {open && <LessonList gradeId={gradeId} parentType="chapter" parentId={chapter.id} />}
    </details>
  );
}

function TopicAccordionItem({ gradeId, topic }: { gradeId: number; topic: Topic }) {
  const [open, setOpen] = useSessionState(`mv:acc:topic:${topic.id}`, false);
  return (
    <details
      className="group overflow-hidden rounded-xl border border-line bg-card"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 text-sm font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <FolderOpen className="h-4 w-4 shrink-0 text-accent-ink" />{' '}
          {topic.name ?? `Chủ đề ${topic.id}`}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-90" />
      </summary>
      {open && <LessonList gradeId={gradeId} parentType="topic" parentId={topic.id} />}
    </details>
  );
}

export function TopicGroupAccordionItem({
  gradeId,
  group,
  defaultOpen,
}: {
  gradeId: number;
  group: TopicGroup;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useSessionState(`mv:acc:topic-group:${group.id}`, !!defaultOpen);
  const topics = useQuery({
    queryKey: ['topics', group.id],
    queryFn: () => apiClient.get<Topic[]>(`/topics?topicGroupId=${group.id}`),
    enabled: open,
  });

  return (
    <details
      className="group overflow-hidden rounded-2xl border border-line bg-card shadow-sm"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-[17px] font-bold text-ink marker:content-none [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <FolderOpen className="h-5 w-5 shrink-0 text-accent-ink" />{' '}
          {group.name ?? `Chuyên đề ${group.id}`}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-90" />
      </summary>
      {open && (
        <div className="flex flex-col gap-2 border-t border-line p-3">
          {topics.isLoading && <p className="text-sm text-muted">Đang tải...</p>}
          {topics.data?.length === 0 && <p className="text-sm text-muted">Chưa có chủ đề nào.</p>}
          {topics.data?.map((topic) => (
            <TopicAccordionItem key={topic.id} gradeId={gradeId} topic={topic} />
          ))}
        </div>
      )}
    </details>
  );
}
