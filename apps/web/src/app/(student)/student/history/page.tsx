'use client';

import type { HistoryItem, StatisticsBundle } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  ChevronRight,
  CheckCircle2,
  Clock3,
  ClipboardList,
  PenLine,
  Search,
  Target,
  Trophy,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo } from 'react';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useSessionState } from '@/lib/use-session-state';
import { cn } from '@/lib/utils';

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
const TYPE_ICON: Record<string, typeof PenLine> = {
  practice: PenLine,
  assignment: ClipboardList,
  exam: Award,
};

function scoreColor(score: number | null) {
  if (score === null) return 'text-muted';
  if (score >= 8) return 'text-emerald-600';
  if (score >= 5) return 'text-blue-600';
  return 'text-red-600';
}

type SortMode = 'newest' | 'oldest' | 'score_desc';
type TypeFilter = 'all' | HistoryItem['type'];

const PAGE_SIZE = 6;
const EMPTY_HISTORY: HistoryItem[] = [];

function HistoryRow({ item }: { item: HistoryItem }) {
  const Icon = TYPE_ICON[item.type];
  const pending = item.score === null;
  const detailHref =
    item.type === 'exam'
      ? `/student/exams/review/${item.id}`
      : item.type === 'assignment'
        ? `/student/assignments/review/${item.id}`
        : `/student/practice/review/${item.id}`;

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-4 shadow-sm transition-all hover:border-accent/40 hover:shadow-md sm:flex-row sm:items-center sm:justify-between md:p-5">
      <div className="flex items-start gap-4 md:items-center">
        <span
          className={cn(
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl',
            TYPE_TINT[item.type],
          )}
        >
          <Icon className="h-6 w-6" />
        </span>
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'rounded px-2 py-0.5 text-[10px] font-bold uppercase',
                TYPE_TINT[item.type],
              )}
            >
              {TYPE_LABEL[item.type]}
            </span>
            <span className="text-xs font-medium text-muted">
              {item.date
                ? new Date(item.date).toLocaleString('vi-VN', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Chưa có ngày'}
            </span>
          </div>
          <h3 className="text-base font-bold leading-tight text-ink md:text-lg">{item.title}</h3>
          {(item.correctCount !== null || item.timeSpentSeconds !== null) && (
            <p className="mt-1 flex items-center gap-3 text-xs text-muted">
              {item.timeSpentSeconds !== null && (
                <span className="flex items-center gap-1">
                  <Clock3 className="h-3.5 w-3.5" />
                  {Math.round(item.timeSpentSeconds / 60)}
                  {item.durationMinutes ? `/${item.durationMinutes}` : ''} phút
                </span>
              )}
              {item.correctCount !== null && item.totalQuestions !== null && (
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Đúng {item.correctCount}/{item.totalQuestions} câu
                </span>
              )}
            </p>
          )}
          {pending && (
            <p className="mt-1 text-xs font-bold text-orange-500">Đang chờ giáo viên chấm điểm</p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-line pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
        <div className="px-2 text-center sm:text-right">
          <span className={cn('block text-2xl font-black md:text-3xl', scoreColor(item.score))}>
            {item.score ?? '--'}
          </span>
          <span className="block text-[10px] font-bold uppercase text-muted">Điểm</span>
        </div>
        {pending ? (
          <button
            disabled
            className="shrink-0 cursor-not-allowed rounded-xl border border-line bg-bg2 px-4 py-2.5 text-sm font-bold text-muted"
          >
            Đang xử lý
          </button>
        ) : (
          <Link
            href={detailHref}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-bg2 px-4 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-line/60"
          >
            Chi tiết <ChevronRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </div>
  );
}

function HistoryContent() {
  const stats = useQuery({
    queryKey: queryKeys.statistics.me(),
    queryFn: () => apiClient.get<StatisticsBundle>('/statistics/me'),
  });

  const router = useRouter();
  const searchParams = useSearchParams();
  // Page lives in the URL (not local state) so that navigating to a "Chi
  // tiết" link and hitting back restores the exact page the student was on,
  // instead of resetting to page 1 on remount.
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const setPage = (next: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next <= 1) params.delete('page');
    else params.set('page', String(next));
    const query = params.toString();
    router.replace(query ? `/student/history?${query}` : '/student/history', { scroll: false });
  };

  const [search, setSearch] = useSessionState('mv:filters:history:search', '');
  const [typeFilter, setTypeFilter] = useSessionState<TypeFilter>('mv:filters:history:type', 'all');
  const [sort, setSort] = useSessionState<SortMode>('mv:filters:history:sort', 'newest');

  const history = stats.data?.history ?? EMPTY_HISTORY;

  const filtered = useMemo(() => {
    let list = history;
    if (typeFilter !== 'all') list = list.filter((h) => h.type === typeFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((h) => h.title.toLowerCase().includes(q));
    }
    const sorted = [...list];
    if (sort === 'newest') {
      sorted.sort(
        (a, b) =>
          (b.date ? new Date(b.date).getTime() : 0) - (a.date ? new Date(a.date).getTime() : 0),
      );
    } else if (sort === 'oldest') {
      sorted.sort(
        (a, b) =>
          (a.date ? new Date(a.date).getTime() : 0) - (b.date ? new Date(b.date).getTime() : 0),
      );
    } else {
      sorted.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    }
    return sorted;
  }, [history, typeFilter, search, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const scored = history.filter((h) => h.score !== null).map((h) => h.score!);
  const avgScore =
    scored.length > 0 ? (scored.reduce((a, b) => a + b, 0) / scored.length).toFixed(1) : '—';
  const perfectCount = scored.filter((s) => s === 10).length;
  const totalSeconds = history.reduce((acc, h) => acc + (h.timeSpentSeconds ?? 0), 0);
  const totalHours = Math.floor(totalSeconds / 3600);
  const totalMinutes = Math.round((totalSeconds % 3600) / 60);

  if (stats.isLoading) return <p className="text-sm text-muted">Đang tải...</p>;

  return (
    <div className="flex max-w-5xl flex-col gap-6 md:gap-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink md:text-3xl">
          Lịch sử làm bài
        </h1>
        <p className="mt-1 text-muted">
          Xem lại toàn bộ kết quả luyện tập và bài kiểm tra của bạn.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 shadow-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Đã hoàn thành
            </div>
            <div className="text-lg font-black text-ink">{history.length} bài</div>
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
            <Trophy className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Điểm tuyệt đối
            </div>
            <div className="text-lg font-black text-ink">{perfectCount} bài</div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 shadow-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
            <Clock3 className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Tổng thời gian
            </div>
            <div className="text-lg font-black text-ink">
              {totalHours}
              <span className="text-xs font-medium">h</span> {totalMinutes}
              <span className="text-xs font-medium">m</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm kiếm tên bài..."
            className="w-full rounded-xl border border-line bg-card py-2.5 pl-10 pr-4 text-sm font-medium text-ink shadow-sm outline-none transition-all focus-visible:ring-2 focus-visible:ring-accent"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as TypeFilter);
              setPage(1);
            }}
            className="flex-1 cursor-pointer appearance-none rounded-xl border border-line bg-card px-4 py-2.5 text-sm font-bold text-ink shadow-sm outline-none transition-colors hover:bg-bg2 sm:flex-none"
          >
            <option value="all">Tất cả loại bài</option>
            <option value="practice">Luyện tập</option>
            <option value="assignment">Bài tập</option>
            <option value="exam">Đề thi</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="flex-1 cursor-pointer appearance-none rounded-xl border border-line bg-card px-4 py-2.5 text-sm font-bold text-ink shadow-sm outline-none transition-colors hover:bg-bg2 sm:flex-none"
          >
            <option value="newest">Mới nhất</option>
            <option value="oldest">Cũ nhất</option>
            <option value="score_desc">Điểm cao xuống thấp</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-3 md:gap-4">
        {pageItems.map((item) => (
          <HistoryRow key={`${item.type}-${item.id}`} item={item} />
        ))}
        {filtered.length === 0 && (
          <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
            Không tìm thấy bài nào phù hợp.
          </p>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-card text-muted transition-colors hover:bg-bg2 disabled:opacity-40"
          >
            ‹
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              onClick={() => setPage(p)}
              className={cn(
                'h-10 w-10 rounded-xl border font-bold transition-colors',
                p === page
                  ? 'border-accent bg-accent text-white'
                  : 'border-line bg-card text-ink hover:bg-bg2',
              )}
            >
              {p}
            </button>
          ))}
          <button
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-card text-muted transition-colors hover:bg-bg2 disabled:opacity-40"
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}

export default function StudentHistoryPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Đang tải...</p>}>
      <HistoryContent />
    </Suspense>
  );
}
