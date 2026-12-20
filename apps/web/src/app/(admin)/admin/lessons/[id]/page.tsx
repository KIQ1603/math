'use client';

import type { LessonSummary } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AdminCard } from '@/components/shared/admin-ui';
import { apiClient } from '@/lib/api-client';
import { LessonEditor } from '../lesson-editor';
import { Loader } from '@/components/ui/loader';

export default function AdminLessonDetailPage() {
  const params = useParams<{ id: string }>();
  const lessonId = Number(params.id);

  const lesson = useQuery({
    queryKey: ['lessons', lessonId],
    queryFn: () => apiClient.get<LessonSummary>(`/lessons/${lessonId}`),
  });

  if (lesson.isLoading) return <Loader />;
  if (!lesson.data) return <p className="text-sm text-red-600">Không tìm thấy bài học.</p>;
  const data = lesson.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
        <Link href="/admin/lessons" className="flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400">
          <ChevronLeft className="h-3 w-3" /> Bài học theo chương
        </Link>
        <span className="text-slate-300 dark:text-slate-600">/</span>
        <span className="font-bold text-slate-800 dark:text-white">{data.title}</span>
      </div>

      <AdminCard className="max-w-full p-6">
        <h1 className="mb-4 text-xl font-bold text-slate-800 dark:text-white">{data.title}</h1>
        <LessonEditor
          lesson={data}
          parent={{ kind: data.parentType, id: data.parentId, label: '' }}
          onSaved={() => undefined}
        />
      </AdminCard>
    </div>
  );
}
