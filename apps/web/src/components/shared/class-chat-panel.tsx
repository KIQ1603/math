'use client';

import { Pin, Send, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/lib/auth-context';
import { useClassChat } from '@/lib/use-class-chat';
import { cn } from '@/lib/utils';

export function ClassChatPanel({
  classId,
  canModerate,
  compact,
}: {
  classId: number;
  canModerate: boolean;
  /** Shorter fixed height for embedding inside a modal instead of taking the full viewport. */
  compact?: boolean;
}) {
  const { user } = useAuth();
  const { messages, connected, sendMessage, pinMessage, deleteMessage } = useClassChat(classId);
  const [draft, setDraft] = useState('');
  const messagesRef = useRef<HTMLDivElement>(null);

  // Scroll only the message list itself — never bubble up to the page. A
  // plain scrollTop assignment on the scroll container can't leak past it
  // the way scrollIntoView could when the container's content is short.
  useEffect(() => {
    const el = messagesRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const visibleMessages = messages.filter((m) => !m.isDeleted);
  const pinned = visibleMessages.filter((m) => m.isPinned);

  return (
    <div
      className={cn(
        'flex flex-col rounded-2xl border border-line bg-card',
        compact ? 'h-[28rem]' : 'h-[32rem]',
      )}
    >
      <div className="flex items-center justify-between border-b border-line px-4 py-2">
        <span className="text-sm font-medium">Chat lớp</span>
        <span
          className={cn('h-2 w-2 rounded-full', connected ? 'bg-emerald-500' : 'bg-red-500')}
          title={connected ? 'Đã kết nối' : 'Mất kết nối'}
        />
      </div>

      {pinned.length > 0 && (
        <div className="flex flex-col gap-1 border-b border-line bg-bg2 px-4 py-2">
          {pinned.map((m) => (
            <div key={m.id} className="flex items-center gap-1.5 text-xs text-muted">
              <Pin className="h-3 w-3" /> {m.content}
            </div>
          ))}
        </div>
      )}

      <div ref={messagesRef} className="flex-1 overflow-y-auto p-4">
        <div className="flex flex-col gap-3">
          {visibleMessages.map((m) => {
            const isMine = m.senderId === user?.id;
            return (
              <div
                key={m.id}
                className={cn('flex gap-2', isMine ? 'justify-end' : 'justify-start')}
              >
                <div
                  className={cn(
                    'group relative max-w-xs rounded-2xl px-4 py-2 text-sm',
                    isMine ? 'bg-accent text-white' : 'bg-bg2',
                  )}
                >
                  {!isMine && (
                    <div className="mb-0.5 text-xs font-semibold opacity-70">
                      {m.sender?.fullName ?? 'Ẩn danh'}
                    </div>
                  )}
                  {m.content}
                  {canModerate && (
                    <div className="absolute -top-3 right-0 hidden gap-1 group-hover:flex">
                      <button
                        onClick={() => pinMessage(m.id)}
                        className="rounded bg-bg2 p-1 text-ink shadow"
                        aria-label="Ghim"
                      >
                        <Pin className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => deleteMessage(m.id)}
                        className="rounded bg-bg2 p-1 text-red-600 shadow"
                        aria-label="Xóa"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) {
            sendMessage(draft.trim());
            setDraft('');
          }
        }}
        className="flex gap-2 border-t border-line p-3"
      >
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Nhắn gì đó..."
          className="flex-1"
        />
        <Button type="submit" size="icon" disabled={!draft.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
