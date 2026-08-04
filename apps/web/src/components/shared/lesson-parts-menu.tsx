'use client';

import type { LessonContentBlock, LessonExample, LessonSummary, PracticeSetSummary } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, FileDown, FileText, Lock, MessageCircle, PenLine, PlayCircle, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

const BLOCK_ICON = { video: PlayCircle, theory: FileText, pdf: FileDown } as const;
const BLOCK_LABEL_FALLBACK = { video: 'Video', theory: 'Lý thuyết', pdf: 'Tài liệu PDF' } as const;

interface PracticeAttemptRow {
  score: number | string;
}

/** Right-side status for a practice-set row — auto-computed from the
 * student's own real attempts (never manually marked), showing the best
 * score so far instead of a plain done/not-done checkmark. */
function PracticeStatus({ practiceSetId }: { practiceSetId: number }) {
  const attempts = useQuery({
    queryKey: ['practice-sets', practiceSetId, 'attempts', 'mine'],
    queryFn: () => apiClient.get<PracticeAttemptRow[]>(`/practice-sets/${practiceSetId}/attempts/mine`),
  });

  if (!attempts.data) return null;
  if (attempts.data.length === 0) {
    return <span className="shrink-0 text-xs font-medium text-muted">Chưa làm</span>;
  }
  const best = Math.max(...attempts.data.map((a) => Number(a.score)));
  return (
    <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-emerald-600">
      <Trophy className="h-3.5 w-3.5" /> {best.toFixed(1)}/10
    </span>
  );
}

/** Right-side status for a content block / "Ví dụ minh họa" row — these are
 * the only parts a student explicitly marks done themselves. */
function LearnedStatus({ completed }: { completed: boolean }) {
  return completed ? (
    <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-emerald-600">
      <CheckCircle2 className="h-3.5 w-3.5" /> Đã học
    </span>
  ) : (
    <span className="shrink-0 text-xs font-medium text-muted">Chưa học</span>
  );
}

/** Menu of a lesson's parts, in order — any number of content blocks
 * (video/theory/pdf, admin-defined order) interleaved with practice sets, then
 * Ví dụ minh họa (if any) and Đánh giá & bình luận last. Shown inline when a
 * lesson row is expanded in the Bài học accordion. */
export function LessonPartsMenu({ gradeId, lessonId }: { gradeId: number; lessonId: number }) {
  const lesson = useQuery({
    queryKey: queryKeys.lessons.detail(lessonId),
    queryFn: () => apiClient.get<LessonSummary>(`/lessons/${lessonId}`),
  });

  const blocks = useQuery({
    queryKey: ['lessons', lessonId, 'content-blocks'],
    queryFn: () => apiClient.get<LessonContentBlock[]>(`/lessons/${lessonId}/content-blocks`),
  });

  const examples = useQuery({
    queryKey: ['lessons', lessonId, 'examples'],
    queryFn: () => apiClient.get<LessonExample[]>(`/lessons/${lessonId}/examples`),
  });

  const practiceSets = useQuery({
    queryKey: ['practice-sets', 'by-lesson', lessonId],
    queryFn: () => apiClient.get<PracticeSetSummary[]>(`/practice-sets?lessonId=${lessonId}`),
  });

  const partsProgress = useQuery({
    queryKey: ['lessons', lessonId, 'parts', 'progress'],
    queryFn: () => apiClient.get<string[]>(`/lessons/${lessonId}/parts/progress`),
  });

  if (lesson.isLoading)
    return <p className="border-t border-line p-4 text-sm text-muted">Đang tải...</p>;
  if (!lesson.data) return null;

  const lessonBase = `/student/lessons/${gradeId}/l/${lessonId}`;
  const completed = new Set(partsProgress.data ?? []);

  // Content blocks and practice sets share one ordering space (orderIndex) so
  // they interleave into a single sequence, e.g. Video 1, Practice 1, Theory, Video 2.
  const orderedItems = [
    ...(blocks.data ?? []).map((b) => ({
      kind: 'block' as const,
      href: `${lessonBase}/block-${b.id}`,
      label: b.title || BLOCK_LABEL_FALLBACK[b.type],
      icon: BLOCK_ICON[b.type],
      partKey: `block-${b.id}`,
      locked: b.locked,
      orderIndex: b.orderIndex,
    })),
    ...(practiceSets.data?.map((set, i) => ({
      kind: 'practice' as const,
      href: `/student/practice/${set.id}`,
      label: set.title ?? `Luyện tập ${i + 1}`,
      icon: PenLine,
      practiceSetId: set.id,
      locked: set.isLocked,
      orderIndex: set.orderIndex,
    })) ?? []),
  ].sort((a, b) => a.orderIndex - b.orderIndex);

  const parts = [
    ...orderedItems,
    ...(examples.data && examples.data.length > 0
      ? [
          {
            kind: 'block' as const,
            href: `${lessonBase}/examples`,
            label: 'Ví dụ minh họa',
            icon: Sparkles,
            partKey: 'examples',
            locked: false,
          },
        ]
      : []),
    {
      kind: 'other' as const,
      href: `${lessonBase}/discussion`,
      label: 'Đánh giá & bình luận',
      icon: MessageCircle,
      locked: false,
    },
  ];

  return (
    <div className="flex flex-col gap-2 border-t border-line p-3 pl-9">
      {parts.map((part) => (
        <Link
          key={part.href}
          href={part.href}
          className="flex items-center justify-between gap-2.5 rounded-xl border border-line bg-card px-4 py-3 text-left text-sm font-medium text-muted transition-colors hover:border-accent/40 hover:bg-line/10 hover:text-ink"
        >
          <span className="flex min-w-0 items-center gap-2.5 truncate">
            <part.icon className="h-4 w-4 shrink-0" /> <span className="truncate">{part.label}</span>
          </span>
          {part.locked ? (
            <Lock className="h-4 w-4 shrink-0 text-amber-500" />
          ) : part.kind === 'practice' ? (
            <PracticeStatus practiceSetId={part.practiceSetId} />
          ) : part.kind === 'block' ? (
            <LearnedStatus completed={completed.has(part.partKey)} />
          ) : null}
        </Link>
      ))}
    </div>
  );
}
