'use client';

import type { ContinueLearningInfo, Grade, GradeProgress } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { Box, ChevronRight, PlayCircle, Route } from 'lucide-react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

const TILE_COLORS = [
  'bg-blue-50 text-blue-600',
  'bg-indigo-50 text-indigo-600',
  'bg-teal-50 text-teal-600',
  'bg-purple-50 text-purple-600',
  'bg-orange-50 text-orange-500',
  'bg-emerald-50 text-emerald-600',
];
const BAR_COLORS = [
  'bg-blue-600',
  'bg-indigo-600',
  'bg-teal-600',
  'bg-purple-600',
  'bg-orange-500',
  'bg-emerald-500',
];

function statusLabel(percent: number, total: number) {
  if (total === 0) return { text: 'Đang cập nhật', tone: 'text-muted' };
  if (percent >= 100) return { text: 'Hoàn thành xuất sắc', tone: 'text-emerald-600' };
  if (percent > 0) return { text: 'Đang học', tone: 'text-accent-ink' };
  return { text: 'Chưa bắt đầu', tone: 'text-muted' };
}

export default function StudentLessonsGradeListPage() {
  const grades = useQuery({
    queryKey: ['grades'],
    queryFn: () => apiClient.get<Grade[]>('/grades'),
  });

  const gradeProgress = useQuery({
    queryKey: ['lessons', 'grade-progress', 'mine'],
    queryFn: () => apiClient.get<GradeProgress[]>('/lessons/grade-progress/mine'),
  });
  const progressByGrade = new Map((gradeProgress.data ?? []).map((g) => [g.gradeId, g]));

  const continueLearning = useQuery({
    queryKey: ['lessons', 'continue', 'all'],
    queryFn: () => apiClient.get<ContinueLearningInfo | null>('/lessons/continue'),
  });

  return (
    <div className="flex flex-col gap-8 md:gap-10">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink md:text-3xl">
          Lộ trình học tập
        </h1>
        <p className="mt-1 text-muted md:mt-2">
          Khám phá toàn bộ chương trình Toán học theo từng khối lớp.
        </p>
      </div>

      {continueLearning.data && (
        <section>
          <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted md:mb-4">
            Gần đây nhất
          </h2>
          <Link
            href={`/student/lessons/direct/${continueLearning.data.lessonId}/${continueLearning.data.part}`}
            className="group relative flex flex-col gap-5 overflow-hidden rounded-2xl border border-line bg-card p-5 shadow-sm transition-shadow hover:shadow-md md:flex-row md:items-center md:gap-8 md:p-8"
          >
            <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-bl-full bg-accent/5 transition-transform duration-500 group-hover:scale-110 md:h-64 md:w-64" />
            <div className="relative flex flex-1 items-start gap-4 md:items-center md:gap-8">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-accent text-white shadow-lg shadow-accent/20 md:h-20 md:w-20">
                <Route className="h-8 w-8 md:h-10 md:w-10" />
              </span>
              <div className="flex-1">
                {continueLearning.data.chapterName && (
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-accent-ink md:mb-2 md:text-xs">
                    <span className="rounded bg-accent/10 px-2 py-0.5">
                      {continueLearning.data.chapterName}
                    </span>
                  </div>
                )}
                <h3 className="mb-1 text-lg font-bold leading-tight text-ink md:text-xl">
                  {continueLearning.data.lessonTitle}
                </h3>
                <p className="text-xs text-muted md:text-sm">Nhấn để tiếp tục học ngay.</p>
              </div>
            </div>
            <span className="relative flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-ink px-6 py-3 text-sm font-bold text-white shadow-lg transition-colors group-hover:bg-ink/85 dark:text-bg md:w-auto md:px-8 md:py-4">
              <PlayCircle className="h-5 w-5" /> Tiếp tục học
            </span>
          </Link>
        </section>
      )}

      <section>
        <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-muted md:mb-6">
          Thư viện bài giảng theo khối lớp
        </h2>

        {grades.isLoading && <Loader />}
        {!grades.isLoading && grades.data?.length === 0 && (
          <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
            Hệ thống chưa thiết lập lớp học nào.
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 md:gap-6">
          {grades.data?.map((grade, i) => {
            const prog = progressByGrade.get(grade.id);
            const percent = prog?.percent ?? 0;
            const total = prog?.total ?? 0;
            const status = statusLabel(percent, total);
            return (
              <Link
                key={grade.id}
                href={`/student/lessons/${grade.id}`}
                className="group flex flex-col rounded-2xl border border-line bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-md md:p-6"
              >
                <div className="mb-4 flex items-center gap-4">
                  <span
                    className={cn(
                      'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-110',
                      TILE_COLORS[i % TILE_COLORS.length],
                    )}
                  >
                    <Box className="h-6 w-6" />
                  </span>
                  <span className="rounded bg-bg2 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                    Chương trình SGK
                  </span>
                </div>
                <h3 className="mb-1 text-base font-bold text-ink md:text-lg">
                  {grade.name ?? `Lớp #${grade.id}`}
                </h3>
                <p className="mb-5 line-clamp-2 flex-1 text-xs text-muted md:mb-6 md:text-sm">
                  Toàn bộ chương trình Toán {grade.name ?? ''} theo Sách Giáo Khoa và chuyên đề nâng
                  cao.
                </p>
                <div>
                  <div className="mb-1.5 flex justify-between text-[11px] font-bold md:mb-2 md:text-xs">
                    <span className={status.tone}>{status.text}</span>
                    <span className={status.tone}>{percent}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full border border-line bg-bg2">
                    <div
                      className={cn(
                        'h-1.5 rounded-full transition-all',
                        percent > 0 ? BAR_COLORS[i % BAR_COLORS.length] : 'bg-line',
                      )}
                      style={{ width: `${Math.max(percent, total === 0 ? 0 : 2)}%` }}
                    />
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-end gap-1 text-xs font-bold text-muted transition-colors group-hover:text-accent-ink">
                  Vào học <ChevronRight className="h-4 w-4" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
