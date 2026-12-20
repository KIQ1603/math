'use client';

import type { LessonSummary, PaginatedResult } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

export default function TeacherLessonsPage() {
  // Lessons are admin-authored system content (todo.md rule) — teachers only
  // browse/reference them here, never create or edit. No mine=true filter:
  // this is the shared catalog, not a personal list.
  const lessons = useQuery({
    queryKey: queryKeys.lessons.list({}),
    queryFn: () => apiClient.get<PaginatedResult<LessonSummary>>('/lessons?limit=100'),
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-slate-800 md:text-3xl">Bài học</h1>
        <p className="mt-1 text-sm text-slate-500">
          Bài học do admin biên soạn — bạn có thể xem để tham khảo, không chỉnh sửa được.
        </p>
      </div>

      {lessons.isLoading && <Loader />}
      {lessons.data && lessons.data.data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
          Chưa có bài học nào.
        </p>
      )}
      <div className="flex flex-col gap-3">
        {lessons.data?.data.map((l) => (
          <Link
            key={l.id}
            href={`/teacher/lessons/${l.id}`}
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-indigo-300 hover:shadow-md"
          >
            <span className="font-bold text-slate-800">{l.title}</span>
            <span
              className={cn(
                'rounded-full px-2.5 py-1 text-[10px] font-bold uppercase',
                l.status === 'published'
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-slate-100 text-slate-500',
              )}
            >
              {l.status === 'published' ? 'Đã công bố' : 'Nháp'}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
