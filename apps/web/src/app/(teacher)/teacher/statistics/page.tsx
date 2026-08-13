'use client';

import type { ClassOverviewEntry, ClassSummary, LeaderboardEntry } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import { useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

function StudentBarChart({
  title,
  entries,
  max,
  barColor,
}: {
  title: string;
  entries: { label: string; value: number; display: string }[];
  max: number;
  barColor: string;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <h3 className="mb-6 flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-800">
        <BarChart3 className="h-[18px] w-[18px] text-indigo-500" /> {title}
      </h3>
      <div className="flex h-56 w-full items-end gap-3 overflow-x-auto px-1">
        {entries.map((e) => (
          <div
            key={e.label}
            className="flex h-full min-w-[44px] flex-1 flex-col items-center justify-end"
          >
            <span className="mb-1 text-[10px] font-bold text-slate-500">{e.display}</span>
            <div
              className={`w-full max-w-[36px] rounded-t-md ${barColor} transition-all`}
              style={{ height: `${Math.max(2, (e.value / max) * 100)}%` }}
            />
            <span className="mt-2 w-full truncate text-center text-[10px] font-bold text-slate-600">
              {e.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TeacherStatisticsPage() {
  const [classId, setClassId] = useState<number | null>(null);

  const classes = useQuery({
    queryKey: queryKeys.classes.mine(),
    queryFn: () => apiClient.get<ClassSummary[]>('/classes/mine'),
  });
  const activeClassId = classId ?? classes.data?.[0]?.id ?? null;

  const overview = useQuery({
    queryKey: queryKeys.statistics.class(activeClassId ?? 0),
    queryFn: () => apiClient.get<ClassOverviewEntry[]>(`/statistics/classes/${activeClassId}`),
    enabled: !!activeClassId,
  });

  const leaderboard = useQuery({
    queryKey: queryKeys.statistics.leaderboard(activeClassId ?? undefined),
    queryFn: () =>
      apiClient.get<LeaderboardEntry[]>(`/statistics/leaderboard?classId=${activeClassId}`),
    enabled: !!activeClassId,
  });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-slate-800 md:text-3xl">
          Thống kê lớp học
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Tiến độ và kết quả học tập của học sinh trong lớp.
        </p>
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

      {overview.data && overview.data.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <StudentBarChart
            title="Điểm TB đề thi theo học sinh"
            entries={overview.data.map((o) => ({
              label: o.student.fullName ?? o.student.email,
              value: o.averageExamScore ?? 0,
              display: o.averageExamScore !== null ? o.averageExamScore.toFixed(1) : '—',
            }))}
            max={10}
            barColor="bg-indigo-500"
          />
          <StudentBarChart
            title="Tiến độ hoàn thành bài học theo học sinh"
            entries={overview.data.map((o) => ({
              label: o.student.fullName ?? o.student.email,
              value: o.lessonCompletionPercent,
              display: `${o.lessonCompletionPercent}%`,
            }))}
            max={100}
            barColor="bg-emerald-500"
          />
        </div>
      )}

      <div>
        <h2 className="mb-3 text-sm font-black uppercase tracking-wider text-slate-800">
          Tổng quan học sinh
        </h2>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="hide-scrollbar overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold">Học sinh</th>
                <th className="px-4 py-3 font-bold">Tiến độ bài học</th>
                <th className="px-4 py-3 font-bold">Điểm TB đề thi</th>
                <th className="px-4 py-3 font-bold">Số đề đã làm</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {overview.data?.map((o) => (
                <tr key={o.student.id}>
                  <td className="px-4 py-3 font-bold text-slate-800">
                    {o.student.fullName ?? o.student.email}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{o.lessonCompletionPercent}%</td>
                  <td className="px-4 py-3 text-slate-600">{o.averageExamScore ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{o.examCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {overview.data?.length === 0 && (
            <p className="p-4 text-sm text-slate-400">Chưa có học sinh nào.</p>
          )}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-black uppercase tracking-wider text-slate-800">
          Bảng xếp hạng (theo điểm thi trung bình)
        </h2>
        <div className="flex flex-col gap-2">
          {leaderboard.data?.map((entry, i) => (
            <div
              key={entry.studentId}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
            >
              <span className="text-sm font-bold text-slate-800">
                #{i + 1} {entry.fullName ?? `Học sinh #${entry.studentId}`}
              </span>
              <span className="text-sm text-slate-500">
                {entry.averageScore} điểm ({entry.examCount} đề)
              </span>
            </div>
          ))}
          {leaderboard.data?.length === 0 && (
            <p className="text-sm text-slate-400">Chưa có dữ liệu.</p>
          )}
        </div>
      </div>
    </div>
  );
}
