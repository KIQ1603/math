'use client';

import type { LeaderboardEntry } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

export default function AdminStatisticsPage() {
  const leaderboard = useQuery({
    queryKey: queryKeys.statistics.leaderboard(),
    queryFn: () => apiClient.get<LeaderboardEntry[]>('/statistics/leaderboard'),
  });

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Thống kê toàn hệ thống</h1>
        <p className="mt-1 text-muted">Bảng xếp hạng điểm thi trung bình toàn tenant.</p>
      </div>

      <div className="flex flex-col gap-2">
        {leaderboard.data?.map((entry, i) => (
          <div key={entry.studentId} className="flex items-center justify-between rounded-xl border border-line bg-card p-3">
            <span className="text-sm font-medium">
              #{i + 1} {entry.fullName ?? `Học sinh #${entry.studentId}`}
            </span>
            <span className="text-sm text-muted">
              {entry.averageScore} điểm ({entry.examCount} đề)
            </span>
          </div>
        ))}
        {leaderboard.data?.length === 0 && <p className="text-sm text-muted">Chưa có dữ liệu.</p>}
      </div>
    </div>
  );
}
