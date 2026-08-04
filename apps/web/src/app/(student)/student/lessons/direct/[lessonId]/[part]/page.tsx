'use client';

import type { LessonContentBlock, LessonContentBlockType, LessonSummary } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound, useParams } from 'next/navigation';
import { LessonPartContent } from '@/components/shared/lesson-content-panel';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

const FIXED_PART_LABEL: Record<string, string> = {
  examples: 'Ví dụ minh họa',
  discussion: 'Đánh giá & bình luận',
};
const BLOCK_TYPE_LABEL: Record<LessonContentBlockType, string> = {
  video: 'Video',
  theory: 'Lý thuyết',
  pdf: 'Tài liệu PDF',
};

function isValidPart(value: string): boolean {
  return value in FIXED_PART_LABEL || /^block-\d+$/.test(value);
}

/** Same content as the [gradeId]/l/[lessonId]/[part] route, reached without a grade context (e.g. from Bài học đã lưu). */
export default function StudentLessonDirectPartPage() {
  const params = useParams<{ lessonId: string; part: string }>();
  const lessonId = Number(params.lessonId);
  const blockId = /^block-(\d+)$/.exec(params.part)?.[1];

  const lesson = useQuery({
    queryKey: queryKeys.lessons.detail(lessonId),
    queryFn: () => apiClient.get<LessonSummary>(`/lessons/${lessonId}`),
  });

  const block = useQuery({
    queryKey: ['content-blocks', blockId],
    queryFn: () => apiClient.get<LessonContentBlock>(`/content-blocks/${blockId}`),
    enabled: blockId !== undefined,
  });

  if (!isValidPart(params.part)) {
    notFound();
  }

  const partLabel =
    FIXED_PART_LABEL[params.part] ?? block.data?.title ?? (block.data ? BLOCK_TYPE_LABEL[block.data.type] : '...');

  return (
    <div className="flex max-w-full flex-col gap-6">
      <div>
        <Link
          href="/student/bookmarks"
          className="flex items-center gap-1 text-sm text-muted hover:text-ink"
        >
          <ChevronLeft className="h-4 w-4" /> Bài học đã lưu
        </Link>
        <h1 className="mt-1 text-2xl font-bold">{lesson.data?.title ?? '...'}</h1>
        <p className="mt-1 text-muted">{partLabel}</p>
      </div>

      <LessonPartContent lessonId={lessonId} part={params.part} />
    </div>
  );
}
