'use client';

import type {
  LessonContentBlock,
  LessonExample,
  LessonRatingSummary,
  LessonSummary,
  PracticeSetSummary,
  SafeQuestion,
} from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { FileDown, FileText, PlayCircle, Star } from 'lucide-react';
import { useParams } from 'next/navigation';
import { LessonComments } from '@/components/shared/lesson-comments';
import { MathContent } from '@/components/shared/math-content';
import { Badge } from '@/components/ui/badge';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

const BLOCK_ICON = { video: PlayCircle, theory: FileText, pdf: FileDown } as const;
const BLOCK_LABEL_FALLBACK = { video: 'Video', theory: 'Lý thuyết', pdf: 'Tài liệu PDF' } as const;

// Read-only: lessons/examples/practice sets are admin-authored system content
// (todo.md rule) — teachers reference them here, they don't edit. Comment
// moderation stays available (unrelated module 14 privilege).
function ContentBlocksViewer({ lessonId }: { lessonId: number }) {
  const blocks = useQuery({
    queryKey: ['lessons', lessonId, 'content-blocks'],
    queryFn: () => apiClient.get<LessonContentBlock[]>(`/lessons/${lessonId}/content-blocks`),
  });

  if (blocks.isLoading) return <p className="text-sm text-muted">Đang tải...</p>;
  if (!blocks.data || blocks.data.length === 0) {
    return <p className="text-sm text-muted">Bài học này chưa có nội dung.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {blocks.data.map((b) => {
        const Icon = BLOCK_ICON[b.type];
        return (
          <div key={b.id} className="rounded-xl border border-line bg-card p-4">
            <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <Icon className="h-4 w-4 shrink-0 text-muted" /> {b.title || BLOCK_LABEL_FALLBACK[b.type]}
            </div>
            {b.type === 'video' && (
              <a href={b.content ?? undefined} target="_blank" rel="noreferrer" className="text-sm text-indigo-600 underline">
                {b.content}
              </a>
            )}
            {b.type === 'pdf' && (
              <a href={b.content ?? undefined} target="_blank" rel="noreferrer" className="text-sm text-indigo-600 underline">
                {b.content}
              </a>
            )}
            {b.type === 'theory' && b.content && (
              <div className="text-sm">
                <MathContent text={b.content} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function PracticeSetsViewer({ lessonId }: { lessonId: number }) {
  const sets = useQuery({
    queryKey: ['practice-sets', 'by-lesson', lessonId],
    queryFn: () => apiClient.get<PracticeSetSummary[]>(`/practice-sets?lessonId=${lessonId}`),
  });

  if (sets.isLoading) return <p className="text-sm text-muted">Đang tải...</p>;
  if (!sets.data || sets.data.length === 0) {
    return <p className="text-sm text-muted">Bài học này chưa có bài luyện tập.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {sets.data.map((set, i) => (
        <PracticeSetQuestions key={set.id} setId={set.id} title={set.title ?? `Luyện tập ${i + 1}`} />
      ))}
    </div>
  );
}

function PracticeSetQuestions({ setId, title }: { setId: number; title: string }) {
  const attachedQuestions = useQuery({
    queryKey: queryKeys.practiceSets.questions(setId),
    queryFn: () => apiClient.get<SafeQuestion[]>(`/practice-sets/${setId}/questions`),
  });

  return (
    <div>
      <p className="mb-2 text-sm font-semibold">{title}</p>
      <div className="flex flex-col gap-2">
        {attachedQuestions.data?.length === 0 && (
          <p className="text-sm text-muted">Chưa có câu hỏi nào trong bài luyện tập.</p>
        )}
        {attachedQuestions.data?.map((q) => (
          <div
            key={q.id}
            className="flex items-center justify-between rounded-xl border border-line bg-card p-3"
          >
            <div className="min-w-0 flex-1 truncate text-sm">
              <MathContent text={q.content} />
            </div>
            <Badge variant="muted" className="ml-2 shrink-0">
              {q.questionType.name}
            </Badge>
          </div>
        ))}
      </div>
    </div>
  );
}

function LessonExamplesViewer({ lessonId }: { lessonId: number }) {
  const examples = useQuery({
    queryKey: ['lessons', lessonId, 'examples'],
    queryFn: () => apiClient.get<LessonExample[]>(`/lessons/${lessonId}/examples`),
  });

  if (examples.data?.length === 0) {
    return <p className="text-sm text-muted">Chưa có ví dụ minh họa nào.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {examples.data?.map((ex, i) => (
        <div key={ex.id} className="rounded-xl border border-line bg-card p-4">
          <div className="mb-1 text-xs font-semibold text-muted">Ví dụ {i + 1}</div>
          {ex.content && (
            <p className="text-sm">
              <MathContent text={ex.content} />
            </p>
          )}
          <p className="mt-2 text-sm text-muted">
            Lời giải: <MathContent text={ex.solution} />
          </p>
        </div>
      ))}
    </div>
  );
}

export default function TeacherLessonViewPage() {
  const params = useParams<{ id: string }>();
  const lessonId = Number(params.id);

  const lesson = useQuery({
    queryKey: queryKeys.lessons.detail(lessonId),
    queryFn: () => apiClient.get<LessonSummary>(`/lessons/${lessonId}`),
  });

  const ratingSummary = useQuery({
    queryKey: ['lessons', lessonId, 'ratings', 'summary'],
    queryFn: () => apiClient.get<LessonRatingSummary>(`/lessons/${lessonId}/ratings/summary`),
  });

  if (lesson.isLoading) return <p className="text-sm text-muted">Đang tải...</p>;
  if (!lesson.data) return <p className="text-sm text-red-600">Không tìm thấy bài học.</p>;
  const data = lesson.data;

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{data.title}</h1>
        <div className="flex items-center gap-3">
          {ratingSummary.data && ratingSummary.data.count > 0 && (
            <span className="flex items-center gap-1 text-sm text-muted">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {ratingSummary.data.average.toFixed(1)} ({ratingSummary.data.count})
            </span>
          )}
          <Badge variant={data.status === 'published' ? 'success' : 'muted'}>
            {data.status === 'published' ? 'Đã công bố' : 'Nháp'}
          </Badge>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Nội dung bài học</h2>
        <ContentBlocksViewer lessonId={lessonId} />
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Ví dụ minh họa</h2>
        <LessonExamplesViewer lessonId={lessonId} />
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Bài luyện tập</h2>
        <PracticeSetsViewer lessonId={lessonId} />
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Bình luận</h2>
        <LessonComments lessonId={lessonId} canModerate />
      </div>
    </div>
  );
}
