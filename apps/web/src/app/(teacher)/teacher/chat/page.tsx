'use client';

import type { ClassSummary } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ClassChatPanel } from '@/components/shared/class-chat-panel';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

export default function TeacherChatPage() {
  const [classId, setClassId] = useState<number | null>(null);

  const classes = useQuery({
    queryKey: queryKeys.classes.mine(),
    queryFn: () => apiClient.get<ClassSummary[]>('/classes/mine'),
  });
  const activeClassId = classId ?? classes.data?.[0]?.id ?? null;

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-slate-800 md:text-3xl">Chat lớp</h1>
      </div>
      {classes.data && classes.data.length > 0 && (
        <select
          value={activeClassId ?? ''}
          onChange={(e) => setClassId(Number(e.target.value))}
          className="w-full max-w-xs rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm outline-none"
        >
          {classes.data.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      )}
      {activeClassId && <ClassChatPanel classId={activeClassId} canModerate />}
    </div>
  );
}
