'use client';

import type { ClassMessage } from '@mathverse/shared-types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { apiClient } from './api-client';
import { getAccessToken } from './token-storage';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

/** Loads history over REST, then keeps it live via the class-chat Socket.IO namespace. */
export function useClassChat(classId: number) {
  const [messages, setMessages] = useState<ClassMessage[]>([]);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get<ClassMessage[]>(`/class-messages?classId=${classId}`)
      .then((history) => {
        if (!cancelled) setMessages(history);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [classId]);

  useEffect(() => {
    const socket = io(`${API_URL}/class-chat`, { auth: { token: getAccessToken() } });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join_class', { classId });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('new_message', (msg: ClassMessage) => {
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    });
    socket.on('message_pinned', (msg: ClassMessage) => {
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, ...msg } : m)));
    });
    socket.on('message_deleted', ({ id }: { id: number }) => {
      setMessages((prev) => prev.filter((m) => m.id !== id));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [classId]);

  const sendMessage = useCallback(
    (content: string) => {
      socketRef.current?.emit('send_message', { classId, content });
    },
    [classId],
  );

  const pinMessage = useCallback((messageId: number) => {
    if (!socketRef.current) return;
    const cId = classId;
    socketRef.current.emit('pin_message', { classId: cId, messageId });
  }, [classId]);

  const deleteMessage = useCallback(
    (messageId: number) => {
      socketRef.current?.emit('delete_message', { classId, messageId });
    },
    [classId],
  );

  return { messages, connected, sendMessage, pinMessage, deleteMessage };
}
