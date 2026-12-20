'use client';

import type { AiAccess, AiConversation, AiMessage } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Info, Construction, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AiMessageContent } from '@/components/shared/ai-message-content';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

/** The assistant is not released yet. Flip to false to bring the chat (and its
 * Premium gate) back — all of the chat code below is kept intact. */
const AI_IN_DEVELOPMENT = true;

function InDevelopmentCard() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-card px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-bg2 text-accent-ink">
        <Construction className="h-7 w-7" />
      </span>
      <h1 className="text-lg font-bold text-ink">Tính năng đang được phát triển</h1>
      <p className="text-sm text-muted">
        Trợ lý AI chưa sẵn sàng sử dụng. Chúng mình đang hoàn thiện và sẽ sớm ra mắt — bạn quay lại sau nhé!
      </p>
    </div>
  );
}

function ThinkingBubble() {
  return (
    <div className="flex justify-start gap-2">
      <Bot className="h-6 w-6 shrink-0 text-accent-ink" />
      <div className="flex items-center gap-2 rounded-2xl bg-bg2 px-4 py-3">
        <span className="text-xs text-muted">Đang suy nghĩ</span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.3s]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.15s]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" />
        </span>
      </div>
    </div>
  );
}

export function AiAssistantPageClient() {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');
  const [pendingUserMessage, setPendingUserMessage] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const scrollAnchorRef = useRef<HTMLDivElement>(null);

  // Teachers always pass; students need an active Premium membership — same
  // gating as lessons/practice sets/system exams.
  const access = useQuery({
    queryKey: ['ai', 'access'],
    queryFn: () => apiClient.get<AiAccess>('/ai/access'),
  });

  // Every user has exactly one ongoing conversation (no list of past "tabs"
  // to manage) — the backend auto-creates it on first use and auto-resets it
  // after 24h of inactivity, so this always resolves to a fresh-enough one.
  const conversation = useQuery({
    queryKey: ['ai', 'conversation'],
    queryFn: () => apiClient.get<AiConversation>('/ai/conversations/mine'),
    enabled: access.data?.allowed === true,
  });

  const conversationId = conversation.data?.id;

  const messages = useQuery({
    queryKey: ['ai', 'conversation', conversationId, 'messages'],
    queryFn: () => apiClient.get<AiMessage[]>(`/ai/conversations/${conversationId}/messages`),
    enabled: !!conversationId,
  });

  const sendMutation = useMutation({
    mutationFn: (content: string) =>
      apiClient.post(`/ai/conversations/${conversationId}/messages`, { content }),
    onMutate: (content) => {
      setSendError(null);
      setPendingUserMessage(content);
      setDraft('');
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['ai', 'conversation', conversationId, 'messages'],
      });
      setPendingUserMessage(null);
    },
    onError: (err, content) => {
      setSendError(err instanceof ApiError ? err.message : 'Không gửi được tin nhắn, thử lại nhé.');
      setPendingUserMessage(null);
      setDraft(content);
    },
  });

  // Keep the latest message in view — new turns should reveal themselves at
  // the bottom of the (fixed-height, internally-scrolling) chat box instead
  // of requiring a manual scroll.
  useEffect(() => {
    scrollAnchorRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.data, pendingUserMessage, sendMutation.isPending]);

  if (AI_IN_DEVELOPMENT) return <InDevelopmentCard />;
  if (access.isLoading) return <Loader />;
  if (access.data && !access.data.allowed) {
    return <InDevelopmentCard />;
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-3xl flex-col gap-3">
      <div className="flex items-center gap-2 rounded-xl border border-line bg-bg2 px-4 py-2.5 text-xs text-muted">
        <Info className="h-3.5 w-3.5 shrink-0 text-accent-ink" />
        Đây là cuộc trò chuyện riêng của bạn — sẽ tự động làm mới sau 24 giờ không hoạt động.
      </div>

      <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-line bg-card">
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {conversation.isLoading || messages.isLoading ? (
            <Loader />
          ) : messages.data?.length === 0 && !pendingUserMessage ? (
            <p className="text-sm text-muted">Hỏi trợ lý AI bất cứ điều gì về bài toán của bạn.</p>
          ) : null}
          <div className="flex flex-col gap-4">
            {messages.data?.map((m) => (
              <div
                key={m.id}
                className={cn('flex gap-2', m.role === 'user' ? 'justify-end' : 'justify-start')}
              >
                {m.role === 'assistant' && <Bot className="h-6 w-6 shrink-0 text-accent-ink" />}
                <div
                  className={cn(
                    'max-w-md rounded-2xl px-4 py-2 text-sm',
                    m.role === 'user' ? 'bg-accent text-white' : 'bg-bg2',
                  )}
                >
                  <AiMessageContent text={m.content} />
                </div>
                {m.role === 'user' && <User className="h-6 w-6 shrink-0 text-muted" />}
              </div>
            ))}
            {pendingUserMessage && (
              <div className="flex justify-end gap-2">
                <div className="max-w-md rounded-2xl bg-accent px-4 py-2 text-sm text-white opacity-70">
                  <AiMessageContent text={pendingUserMessage} />
                </div>
                <User className="h-6 w-6 shrink-0 text-muted" />
              </div>
            )}
            {sendMutation.isPending && <ThinkingBubble />}
            <div ref={scrollAnchorRef} />
          </div>
        </div>
        {sendError && <p className="px-4 pb-1 text-xs text-red-600">{sendError}</p>}
        {conversationId && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim() && !sendMutation.isPending) sendMutation.mutate(draft);
            }}
            className="flex gap-2 border-t border-line p-4"
          >
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Hỏi trợ lý AI về bài toán của bạn..."
              className="flex-1"
              disabled={sendMutation.isPending}
            />
            <Button type="submit" disabled={sendMutation.isPending || !draft.trim()}>
              Gửi
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
