'use client';

import type { LessonContentBlock, LessonExample, LessonRatingSummary, LessonSummary } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, CheckCircle2, Lock, Star } from 'lucide-react';
import Link from 'next/link';
import { LessonComments } from '@/components/shared/lesson-comments';
import { MathContent } from '@/components/shared/math-content';
import { StarRating } from '@/components/shared/star-rating';
import { TheoryContent } from '@/components/shared/theory-content';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { Loader } from '@/components/ui/loader';

/** Admins paste whatever URL YouTube gives them when they hit "Share"
 * (youtu.be/<id>, youtube.com/watch?v=<id>, /shorts/<id>...) — none of those
 * are embeddable, YouTube's X-Frame-Options blocks them inside an <iframe>
 * and the video just renders blank. Only youtube.com/embed/<id> is allowed,
 * so rewrite to that form; anything not recognized as YouTube (Vimeo, Google
 * Drive, a school's own host, ...) passes through unchanged. */
function toEmbeddableVideoUrl(url: string): string {
  let host: string;
  let parsed: URL;
  try {
    parsed = new URL(url);
    host = parsed.hostname.replace(/^www\./, '');
  } catch {
    return url;
  }

  if (host === 'youtu.be') {
    const id = parsed.pathname.slice(1).split('/')[0];
    if (id) return `https://www.youtube.com/embed/${id}`;
  }

  if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'm.youtube.com') {
    if (parsed.pathname === '/watch') {
      const id = parsed.searchParams.get('v');
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
    const shortsMatch = /^\/shorts\/([^/]+)/.exec(parsed.pathname);
    if (shortsMatch) return `https://www.youtube.com/embed/${shortsMatch[1]}`;
    // Already an /embed/<id> link (or some other youtube.com path) — leave as-is.
  }

  return url;
}

/** Shared "this needs a paid plan" screen — used by any premium-gated content
 * view (lesson parts, practice sets, exams), not just lessons. */
export function PremiumLockCard() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-card p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
        <Lock className="h-5 w-5" />
      </div>
      <div>
        <p className="font-semibold">Nội dung này dành cho gói Premium</p>
        <p className="mt-1 text-sm text-muted">Nâng cấp gói thành viên để xem toàn bộ nội dung.</p>
      </div>
      <Button asChild size="sm">
        <Link href="/student/membership">Xem gói thành viên</Link>
      </Button>
    </div>
  );
}

function parseBlockPart(part: string): number | null {
  const match = /^block-(\d+)$/.exec(part);
  return match ? Number(match[1]) : null;
}

/** Renders exactly one part of a lesson — either a dynamic content block
 * (`block-<id>`, could be a video/theory/pdf, a lesson can have any number of
 * these in any order) or one of the two fixed parts (examples/discussion). */
export function LessonPartContent({ lessonId, part }: { lessonId: number; part: string }) {
  const queryClient = useQueryClient();
  const blockId = parseBlockPart(part);

  const lesson = useQuery({
    queryKey: queryKeys.lessons.detail(lessonId),
    queryFn: () => apiClient.get<LessonSummary>(`/lessons/${lessonId}`),
  });

  const block = useQuery({
    queryKey: ['content-blocks', blockId],
    queryFn: () => apiClient.get<LessonContentBlock>(`/content-blocks/${blockId}`),
    enabled: blockId !== null,
  });

  const partsProgress = useQuery({
    queryKey: ['lessons', lessonId, 'parts', 'progress'],
    queryFn: () => apiClient.get<string[]>(`/lessons/${lessonId}/parts/progress`),
  });

  const examples = useQuery({
    queryKey: ['lessons', lessonId, 'examples'],
    queryFn: () => apiClient.get<LessonExample[]>(`/lessons/${lessonId}/examples`),
    enabled: part === 'examples',
  });

  const ratingSummary = useQuery({
    queryKey: ['lessons', lessonId, 'ratings', 'summary'],
    queryFn: () => apiClient.get<LessonRatingSummary>(`/lessons/${lessonId}/ratings/summary`),
    enabled: part === 'discussion',
  });

  const markPartDoneMutation = useMutation({
    mutationFn: () => apiClient.post(`/lessons/${lessonId}/parts/${part}/complete`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lessons', lessonId, 'parts', 'progress'] });
      queryClient.invalidateQueries({ queryKey: ['lessons', lessonId, 'progress'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.gamification() });
      // Completing this part can also complete the WHOLE lesson (when it was
      // the last required part), which moves every "tiến độ" surface derived
      // from it — chapter %/grade cards on the lessons pages, dashboard
      // widgets, and which lesson "Tiếp tục học" points at next. None of
      // those live-update without this: they're separate queries this
      // mutation never touched before, so they'd silently go stale until a
      // reload (or the global 30s staleTime) happened to catch up.
      queryClient.invalidateQueries({ queryKey: queryKeys.statistics.me() });
      queryClient.invalidateQueries({ queryKey: ['lessons', 'grade-progress', 'mine'] });
      queryClient.invalidateQueries({ queryKey: ['lessons', 'continue'] });
    },
  });

  const rateMutation = useMutation({
    mutationFn: (stars: number) => apiClient.post(`/lessons/${lessonId}/ratings`, { stars }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['lessons', lessonId, 'ratings', 'summary'] }),
  });

  const bookmarks = useQuery({
    queryKey: ['lessons', 'bookmarks', 'mine'],
    queryFn: () => apiClient.get<LessonSummary[]>('/lessons/bookmarks/mine'),
  });
  const isBookmarked = bookmarks.data?.some((b) => b.id === lessonId) ?? false;

  const toggleBookmarkMutation = useMutation({
    mutationFn: () => apiClient.post(`/lessons/${lessonId}/bookmark`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lessons', 'bookmarks', 'mine'] }),
  });

  if (lesson.isLoading || (blockId !== null && block.isLoading)) {
    return <Loader />;
  }
  if (!lesson.data) return <p className="text-sm text-red-600">Không tìm thấy bài học.</p>;
  if (blockId !== null && !block.data) {
    return <p className="text-sm text-red-600">Không tìm thấy nội dung.</p>;
  }

  const isPartCompleted = partsProgress.data?.includes(part) ?? false;
  // Every example in a lesson shares the same lock state (the gate is
  // computed once per lesson, not per example) — the first row stands in
  // for the whole list.
  const isLocked = (block.data?.locked ?? false) || (part === 'examples' && (examples.data?.[0]?.locked ?? false));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={() => toggleBookmarkMutation.mutate()}
          disabled={toggleBookmarkMutation.isPending}
          className="flex items-center gap-1.5 text-sm font-bold text-muted transition-colors hover:text-accent-ink"
        >
          <Bookmark className={isBookmarked ? 'h-4 w-4 fill-red-500 text-red-500' : 'h-4 w-4'} />
          {isBookmarked ? 'Đã lưu' : 'Lưu bài học'}
        </button>
      </div>
      {part !== 'discussion' && !isLocked && (
        <div className="flex items-center justify-end">
          {isPartCompleted ? (
            <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-600">
              <CheckCircle2 className="h-4 w-4" /> Đã hoàn thành
            </span>
          ) : (
            <Button
              size="sm"
              onClick={() => markPartDoneMutation.mutate()}
              disabled={markPartDoneMutation.isPending}
            >
              Đánh dấu đã xong phần này
            </Button>
          )}
        </div>
      )}

      {isLocked && <PremiumLockCard />}

      {!isLocked && block.data?.type === 'video' && block.data.content && (
        <div className="aspect-video overflow-hidden rounded-2xl border border-line">
          <iframe
            src={toEmbeddableVideoUrl(block.data.content)}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

      {!isLocked && block.data?.type === 'theory' && block.data.content && (
        <div className="rounded-2xl border border-line bg-card p-6 md:p-8">
          <TheoryContent text={block.data.content} />
        </div>
      )}

      {!isLocked && block.data?.type === 'pdf' && block.data.content && (
        <div className="flex flex-col gap-3">
          <div className="aspect-[3/4] overflow-hidden rounded-2xl border border-line">
            <iframe src={block.data.content} className="h-full w-full" title={block.data.title ?? 'Tài liệu PDF'} />
          </div>
          {/* Some hosts block iframe embedding (X-Frame-Options) — always give a direct escape hatch. */}
          <a
            href={block.data.content}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-bold text-accent-ink hover:underline"
          >
            Mở tài liệu trong tab mới ↗
          </a>
        </div>
      )}

      {!isLocked && part === 'examples' && (
        <div className="flex flex-col gap-3">
          {examples.data?.map((ex, i) => (
            <div key={ex.id} className="rounded-2xl border border-line bg-card p-5">
              <div className="mb-1 text-xs font-semibold text-muted">Ví dụ {i + 1}</div>
              {ex.content && (
                <p className="text-sm">
                  <MathContent text={ex.content} />
                </p>
              )}
              <p className="mt-2 text-sm text-muted">
                Lời giải: <MathContent text={ex.solution ?? ''} />
              </p>
            </div>
          ))}
        </div>
      )}

      {part === 'discussion' && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2 rounded-2xl border border-line bg-card p-5">
            <h2 className="flex items-center gap-1.5 text-lg font-semibold">
              <Star className="h-4 w-4 text-amber-400" /> Đánh giá bài học
            </h2>
            <div className="flex items-center gap-3">
              <StarRating
                value={rateMutation.variables ?? 0}
                onChange={(stars) => rateMutation.mutate(stars)}
              />
              {ratingSummary.data && ratingSummary.data.count > 0 && (
                <span className="text-sm text-muted">
                  {ratingSummary.data.average.toFixed(1)} / 5 ({ratingSummary.data.count} lượt đánh
                  giá)
                </span>
              )}
            </div>
          </div>

          <div>
            <h2 className="mb-3 text-lg font-semibold">Bình luận</h2>
            <LessonComments lessonId={lessonId} canModerate={false} />
          </div>
        </div>
      )}
    </div>
  );
}
