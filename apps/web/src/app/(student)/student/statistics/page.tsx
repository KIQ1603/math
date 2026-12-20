'use client';

import type { HistoryItem, StatisticsBundle } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Clock, FileText, MinusCircle, Target } from 'lucide-react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

const TYPE_LABEL: Record<string, string> = {
  practice: 'Luyện tập',
  assignment: 'Bài tập',
  exam: 'Đề thi',
};
const TYPE_TINT: Record<string, string> = {
  practice: 'bg-purple-50 text-purple-600',
  assignment: 'bg-gray-100 text-gray-600',
  exam: 'bg-blue-50 text-blue-600',
};

function scoreColor(score: number | null) {
  if (score === null) return 'text-muted';
  if (score >= 8) return 'text-emerald-600';
  if (score >= 5) return 'text-blue-600';
  return 'text-red-600';
}

function HistoryCard({ item }: { item: HistoryItem }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-line bg-card p-4 shadow-sm transition-shadow hover:border-blue-300 hover:shadow-md md:p-5">
      <span
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
          TYPE_TINT[item.type],
        )}
      >
        <FileText className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
          {TYPE_LABEL[item.type]}
        </span>
        <div className="truncate font-bold text-ink">{item.title}</div>
        <div className="mt-0.5 text-xs text-muted">
          {item.date ? new Date(item.date).toLocaleDateString('vi-VN') : 'Chưa có ngày'}
        </div>
      </div>
      <div className={cn('text-2xl font-black', scoreColor(item.score))}>{item.score ?? '—'}</div>
    </div>
  );
}

export default function StudentStatisticsPage() {
  const stats = useQuery({
    queryKey: queryKeys.statistics.me(),
    queryFn: () => apiClient.get<StatisticsBundle>('/statistics/me'),
  });

  if (stats.isLoading) return <Loader />;
  if (!stats.data) return null;
  const { lessonProgress, strengthsWeaknesses, history } = stats.data;

  const scored = history.filter((h) => h.score !== null).map((h) => h.score!);
  const avgScore =
    scored.length > 0 ? (scored.reduce((a, b) => a + b, 0) / scored.length).toFixed(1) : '—';
  const bestScore = scored.length > 0 ? Math.max(...scored).toFixed(1) : '—';

  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink md:text-3xl">
          Thống kê học tập
        </h1>
        <p className="mt-1 text-muted">Tiến độ và điểm mạnh/yếu của bạn.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 shadow-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <FileText className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Đã hoàn thành
            </div>
            <div className="text-lg font-black text-ink">{history.length}</div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 shadow-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
            <Target className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Điểm trung bình
            </div>
            <div className="text-lg font-black text-ink">{avgScore}</div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 shadow-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Điểm cao nhất
            </div>
            <div className="text-lg font-black text-ink">{bestScore}</div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 shadow-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Tiến độ CT học
            </div>
            <div className="text-lg font-black text-ink">{lessonProgress.overallPercent}%</div>
          </div>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted">
          Điểm mạnh/yếu theo mức độ
        </h2>
        <div className="flex flex-col gap-2">
          {strengthsWeaknesses.byDifficulty.map((d) => (
            <div
              key={d.difficultyLevelId}
              className="flex items-center justify-between rounded-xl border border-line bg-card p-4 shadow-sm"
            >
              <span className="text-sm font-medium text-ink">{d.name}</span>
              <div className="flex items-center gap-3">
                <div className="h-2 w-32 overflow-hidden rounded-full border border-line bg-bg2">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${d.correctRate}%` }}
                  />
                </div>
                <span className="w-12 text-right text-sm font-bold text-ink">{d.correctRate}%</span>
              </div>
            </div>
          ))}
          {strengthsWeaknesses.byDifficulty.length === 0 && (
            <p className="flex items-center gap-2 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
              <MinusCircle className="h-4 w-4" /> Chưa có dữ liệu.
            </p>
          )}
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
            Lịch sử làm bài gần đây
          </h2>
          <Link
            href="/student/history"
            className="flex items-center gap-1 text-sm font-bold text-accent-ink hover:underline"
          >
            Xem tất cả <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="flex flex-col gap-3">
          {history.slice(0, 5).map((h) => (
            <HistoryCard key={`${h.type}-${h.id}`} item={h} />
          ))}
          {history.length === 0 && (
            <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">
              Chưa có dữ liệu.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
