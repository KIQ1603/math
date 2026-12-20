'use client';

import type { LessonComment } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EyeOff, Reply, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { Loader } from '@/components/ui/loader';

export function LessonComments({ lessonId, canModerate }: { lessonId: number; canModerate: boolean }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<number | null>(null);

  const queryKey = ['lessons', lessonId, 'comments'] as const;

  const comments = useQuery({
    queryKey,
    queryFn: () => apiClient.get<LessonComment[]>(`/lessons/${lessonId}/comments`),
  });

  const addMutation = useMutation({
    mutationFn: (payload: { content: string; parentCommentId?: number }) =>
      apiClient.post(`/lessons/${lessonId}/comments`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      setDraft('');
      setReplyTo(null);
    },
  });

  const hideMutation = useMutation({
    mutationFn: (commentId: number) => apiClient.patch(`/lesson-comments/${commentId}/hide`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const deleteMutation = useMutation({
    mutationFn: (commentId: number) => apiClient.delete(`/lesson-comments/${commentId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const visibleComments = comments.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) {
            addMutation.mutate({ content: draft.trim(), parentCommentId: replyTo ?? undefined });
          }
        }}
        className="flex flex-col gap-2"
      >
        {replyTo !== null && (
          <div className="flex items-center gap-2 text-xs text-muted">
            Đang trả lời bình luận #{replyTo}
            <button type="button" onClick={() => setReplyTo(null)} className="underline">
              Hủy
            </button>
          </div>
        )}
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Viết bình luận..."
          rows={2}
        />
        <Button type="submit" size="sm" className="self-end" disabled={!draft.trim() || addMutation.isPending}>
          {addMutation.isPending ? 'Đang gửi...' : 'Gửi bình luận'}
        </Button>
      </form>

      <div className="flex flex-col gap-3">
        {comments.isLoading && <Loader />}
        {visibleComments.length === 0 && !comments.isLoading && (
          <p className="text-sm text-muted">Chưa có bình luận nào.</p>
        )}
        {visibleComments.map((c) => {
          const isMine = c.userId === user?.id;
          return (
            <div key={c.id} className="rounded-xl border border-line bg-card p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{c.user?.fullName ?? 'Ẩn danh'}</span>
                  {c.isHidden && <span className="text-xs text-muted">(đã ẩn)</span>}
                  {c.parentCommentId && (
                    <span className="text-xs text-muted">↳ trả lời #{c.parentCommentId}</span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setReplyTo(c.id)}
                    className="text-muted hover:text-ink"
                    aria-label="Trả lời"
                  >
                    <Reply className="h-4 w-4" />
                  </button>
                  {canModerate && !c.isHidden && (
                    <button
                      type="button"
                      onClick={() => hideMutation.mutate(c.id)}
                      className="text-muted hover:text-amber-600"
                      aria-label="Ẩn bình luận"
                    >
                      <EyeOff className="h-4 w-4" />
                    </button>
                  )}
                  {(isMine || canModerate) && (
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(c.id)}
                      className="text-muted hover:text-red-600"
                      aria-label="Xóa bình luận"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-1.5 whitespace-pre-wrap text-sm">{c.content}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
