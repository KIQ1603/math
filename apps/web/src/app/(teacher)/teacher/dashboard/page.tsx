'use client';

import type {
  ClassOverviewEntry,
  ClassSummary,
  TeacherActivityEntry,
} from '@mathverse/shared-types';
import { useQueries, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bell,
  BookMarked,
  Calendar,
  ChartBar,
  ChevronRight,
  ClipboardCheck,
  FileEdit,
  FilePlus2,
  History,
  Presentation,
  Users,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { queryKeys } from '@/lib/query-keys';

type TeacherClass = ClassSummary & {
  approvedMemberCount: number;
  pendingMemberCount: number;
  pendingGradingCount: number;
};

const ACTIVITY_LABEL: Record<string, string> = {
  assignment_submitted: 'đã nộp bài tập',
  exam_submitted: 'đã nộp bài thi',
  lesson_completed: 'đã hoàn thành bài học',
  practice_first_attempt: 'đã luyện tập',
};

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return 'Vừa xong';
  if (min < 60) return `${min} phút trước`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} giờ trước`;
  const day = Math.floor(hr / 24);
  if (day === 1) return 'Hôm qua';
  return `${day} ngày trước`;
}

export default function TeacherDashboardPage() {
  const { user } = useAuth();

  const classesQuery = useQuery({
    queryKey: queryKeys.classes.mine(),
    queryFn: () => apiClient.get<TeacherClass[]>('/classes/mine'),
  });
  const classes = classesQuery.data ?? [];

  const overviewQueries = useQueries({
    queries: classes.map((c) => ({
      queryKey: queryKeys.statistics.class(c.id),
      queryFn: () => apiClient.get<ClassOverviewEntry[]>(`/statistics/classes/${c.id}`),
      enabled: classes.length > 0,
    })),
  });

  const activityQuery = useQuery({
    queryKey: ['statistics', 'teacher-activity'],
    queryFn: () => apiClient.get<TeacherActivityEntry[]>('/statistics/teacher/activity?limit=8'),
  });

  const totalStudents = classes.reduce((sum, c) => sum + c.approvedMemberCount, 0);
  const totalPendingGrading = classes.reduce((sum, c) => sum + c.pendingGradingCount, 0);
  const totalPendingJoin = classes.reduce((sum, c) => sum + c.pendingMemberCount, 0);

  const allOverviewEntries = overviewQueries.flatMap((q) => q.data ?? []);
  const scored = allOverviewEntries.filter((e) => e.averageExamScore !== null);
  const avgScore = scored.length
    ? scored.reduce((sum, e) => sum + (e.averageExamScore ?? 0), 0) / scored.length
    : null;

  const classProgress = new Map<number, number>();
  classes.forEach((c, idx) => {
    const entries = overviewQueries[idx]?.data ?? [];
    if (entries.length === 0) return;
    const avg = entries.reduce((sum, e) => sum + e.lessonCompletionPercent, 0) / entries.length;
    classProgress.set(c.id, Math.round(avg * 10) / 10);
  });

  const firstName = user?.fullName ?? user?.email ?? '';

  return (
    <div className="flex flex-col gap-8">
      {/* Hero banner */}
      <div className="relative flex flex-col items-center justify-between gap-6 overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-900 via-indigo-800 to-indigo-600 p-6 text-white shadow-xl shadow-indigo-900/10 md:flex-row md:p-8">
        <div className="relative z-10 space-y-2 text-center md:text-left">
          <h1 className="text-2xl font-black tracking-tight md:text-3xl">Chào {firstName}! 👋</h1>
          <p className="max-w-xl text-sm font-medium text-indigo-200 md:text-base">
            {totalPendingGrading > 0 ? (
              <>
                Bạn có <strong className="text-white">{totalPendingGrading} bài</strong> đang chờ
                chấm điểm trong <strong className="text-white">{classes.length} lớp</strong> bạn phụ
                trách.
              </>
            ) : (
              <>
                Bạn đang phụ trách <strong className="text-white">{classes.length} lớp</strong> với{' '}
                <strong className="text-white">{totalStudents} học sinh</strong>. Không có bài nào
                đang chờ chấm.
              </>
            )}
          </p>
        </div>
        <div className="relative z-10 flex w-full gap-3 md:w-auto">
          <Link
            href="/teacher/schedule"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur-md transition-colors hover:bg-white/20 md:flex-none"
          >
            <Calendar className="h-[18px] w-[18px]" /> Lên lịch thi
          </Link>
          <Link
            href="/teacher/assignments"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-900 transition-all hover:bg-indigo-50 hover:shadow-lg md:flex-none"
          >
            <FileEdit className="h-[18px] w-[18px]" /> Chấm bài ngay
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          {/* Stat tiles */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Users className="h-5 w-5" />
              </div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Tổng học sinh
              </p>
              <h3 className="text-2xl font-black text-slate-800">{totalStudents}</h3>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                <Presentation className="h-5 w-5" />
              </div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Lớp giảng dạy
              </p>
              <h3 className="text-2xl font-black text-slate-800">{classes.length}</h3>
            </div>

            <div
              className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md ${totalPendingGrading > 0 ? 'border-l-4 border-l-amber-400' : ''}`}
            >
              <div className="mb-2 flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
                  <ClipboardCheck className="h-5 w-5" />
                </div>
                {totalPendingGrading > 0 && (
                  <span className="flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-500">
                    <AlertTriangle className="h-3 w-3" /> Cần xử lý
                  </span>
                )}
              </div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Bài chờ chấm
              </p>
              <h3 className="text-2xl font-black text-slate-800">{totalPendingGrading}</h3>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <ChartBar className="h-5 w-5" />
              </div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Điểm TB đề thi
              </p>
              <h3 className="text-2xl font-black text-slate-800">
                {avgScore !== null ? avgScore.toFixed(1) : '—'}
              </h3>
            </div>
          </div>

          {/* Quick access */}
          <div>
            <h2 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-800">
              <FilePlus2 className="h-[18px] w-[18px] text-amber-500" /> Truy cập nhanh
            </h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { label: 'Soạn câu hỏi', href: '/teacher/questions/new', icon: FileEdit },
                { label: 'Xem bài học', href: '/teacher/lessons', icon: BookMarked },
                { label: 'Giao bài tập', href: '/teacher/assignments', icon: ClipboardCheck },
                { label: 'Xem báo cáo', href: '/teacher/statistics', icon: ChartBar },
              ].map(({ label, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-center transition-all hover:-translate-y-1 hover:border-indigo-300 hover:shadow-md"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-50 transition-colors group-hover:bg-indigo-50">
                    <Icon className="h-6 w-6 text-slate-500 group-hover:text-indigo-600" />
                  </div>
                  <span className="text-xs font-bold text-slate-700 group-hover:text-indigo-700">
                    {label}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          {/* Classes table */}
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 p-5 md:p-6">
              <h2 className="flex items-center gap-2 text-base font-black text-slate-800">
                <Presentation className="h-[18px] w-[18px] text-indigo-600" /> Lớp học của bạn
              </h2>
              <Link
                href="/teacher/classes"
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                Xem tất cả
              </Link>
            </div>

            {classesQuery.isLoading && <p className="p-6 text-sm text-slate-400">Đang tải...</p>}
            {classes.length === 0 && !classesQuery.isLoading && (
              <p className="p-6 text-sm text-slate-400">Bạn chưa tạo lớp học nào.</p>
            )}
            {classes.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 md:text-xs">
                      <th className="border-b border-slate-200 p-4 font-bold">Tên Lớp</th>
                      <th className="border-b border-slate-200 p-4 font-bold">Sĩ số</th>
                      <th className="border-b border-slate-200 p-4 font-bold">
                        Tiến độ chương trình
                      </th>
                      <th className="border-b border-slate-200 p-4 text-right font-bold">
                        Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="text-sm">
                    {classes.slice(0, 5).map((c) => {
                      const progress = classProgress.get(c.id) ?? 0;
                      return (
                        <tr key={c.id} className="group transition-colors hover:bg-slate-50/50">
                          <td className="border-b border-slate-100 p-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-sm font-bold text-blue-700">
                                {c.classCode.slice(0, 4)}
                              </div>
                              <div>
                                <p className="font-bold text-slate-800">{c.name}</p>
                                <p className="text-[11px] text-slate-500">Mã lớp: {c.classCode}</p>
                              </div>
                            </div>
                          </td>
                          <td className="border-b border-slate-100 p-4 font-medium text-slate-600">
                            {c.approvedMemberCount} HS
                          </td>
                          <td className="w-48 border-b border-slate-100 p-4">
                            <div className="mb-1 flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-600">Bài học</span>
                              <span
                                className={`font-bold ${progress >= 70 ? 'text-emerald-600' : progress >= 40 ? 'text-amber-500' : 'text-slate-500'}`}
                              >
                                {progress}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100">
                              <div
                                className={`h-1.5 rounded-full ${progress >= 70 ? 'bg-emerald-500' : progress >= 40 ? 'bg-amber-400' : 'bg-slate-300'}`}
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                          </td>
                          <td className="border-b border-slate-100 p-4 text-right">
                            <Link
                              href={`/teacher/classes/${c.id}/manage`}
                              className="inline-flex rounded-lg border border-slate-200 bg-white p-2 text-slate-400 shadow-sm transition-all hover:border-indigo-300 hover:text-indigo-600"
                            >
                              <ChevronRight className="h-[18px] w-[18px]" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-8">
          {/* Attention widget */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <h2 className="mb-5 flex items-center justify-between text-base font-black text-slate-800">
              <span className="flex items-center gap-2">
                <Bell className="h-[18px] w-[18px] text-amber-500" /> Chú ý ngay
              </span>
              {totalPendingJoin + totalPendingGrading > 0 && (
                <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] text-red-600">
                  {totalPendingJoin + totalPendingGrading} việc
                </span>
              )}
            </h2>

            <div className="space-y-4">
              {totalPendingJoin === 0 && totalPendingGrading === 0 && (
                <p className="text-sm text-slate-400">Không có việc cần xử lý ngay.</p>
              )}

              {classes
                .filter((c) => c.pendingMemberCount > 0)
                .map((c) => (
                  <div
                    key={`join-${c.id}`}
                    className="flex items-start gap-3 rounded-2xl border border-red-100 bg-red-50/50 p-3"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                      <UsersRound className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">
                        {c.pendingMemberCount} yêu cầu tham gia lớp
                      </h4>
                      <p className="mt-1 text-xs text-slate-500">
                        Lớp <span className="font-bold text-slate-700">{c.name}</span> có học sinh
                        đang chờ duyệt tham gia.
                      </p>
                      <Link
                        href={`/teacher/classes/${c.id}/manage`}
                        className="mt-2 inline-block text-[11px] font-bold text-red-600 hover:underline"
                      >
                        Xem chi tiết
                      </Link>
                    </div>
                  </div>
                ))}

              {classes
                .filter((c) => c.pendingGradingCount > 0)
                .map((c) => (
                  <div
                    key={`grade-${c.id}`}
                    className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                      <FileEdit className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">
                        {c.pendingGradingCount} bài tự luận chờ chấm
                      </h4>
                      <p className="mt-1 text-xs text-slate-500">
                        Lớp <span className="font-bold text-slate-700">{c.name}</span> có bài nộp
                        đang chờ chấm điểm.
                      </p>
                      <Link
                        href={`/teacher/classes/${c.id}/manage`}
                        className="mt-2 inline-block rounded-lg bg-indigo-600 px-3 py-1 text-[10px] font-bold text-white transition-colors hover:bg-indigo-700"
                      >
                        Chấm bài
                      </Link>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Recent activity */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <h2 className="mb-5 flex items-center gap-2 text-base font-black text-slate-800">
              <History className="h-[18px] w-[18px] text-slate-400" /> Hoạt động gần đây
            </h2>

            {activityQuery.isLoading && <p className="text-sm text-slate-400">Đang tải...</p>}
            {activityQuery.data?.length === 0 && (
              <p className="text-sm text-slate-400">Chưa có hoạt động nào từ học sinh.</p>
            )}
            {activityQuery.data && activityQuery.data.length > 0 && (
              <div className="relative ml-3 space-y-5 border-l-2 border-slate-100 pb-2">
                {activityQuery.data.map((a) => (
                  <div key={a.id} className="relative pl-5">
                    <div className="absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-indigo-400 bg-white" />
                    <p className="mb-1 text-[10px] font-bold text-slate-400">
                      {timeAgo(a.createdAt)}
                    </p>
                    <p className="text-sm text-slate-700">
                      <span className="font-bold text-slate-900">
                        {a.studentName ?? 'Học sinh'}
                      </span>
                      {a.className && <> (Lớp {a.className})</>}{' '}
                      {ACTIVITY_LABEL[a.reason] ?? a.reason}
                      {a.relatedTitle && (
                        <>
                          {' '}
                          <span className="font-medium text-indigo-600">{a.relatedTitle}</span>
                        </>
                      )}
                      .
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
