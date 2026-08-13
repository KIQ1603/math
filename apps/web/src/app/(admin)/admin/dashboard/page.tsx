'use client';

import type { DailyPageviewPoint, DashboardAlerts, DashboardWidgets, DeviceStat, RecentActivityEvent, TopPageStat } from '@mathverse/shared-types';
import {
  ArcElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import {
  AlertTriangle,
  Clock,
  GraduationCap,
  Presentation,
  ShieldAlert,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { Doughnut, Line } from 'react-chartjs-2';
import { useQuery } from '@tanstack/react-query';
import { AdminCard } from '@/components/shared/admin-ui';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Tooltip, Filler);

const DEVICE_COLOR: Record<string, string> = { desktop: '#4F46E5', mobile: '#22D3EE', tablet: '#fb7185' };
const DEVICE_LABEL: Record<string, string> = { desktop: 'Desktop', mobile: 'Mobile', tablet: 'Tablet' };

const ACTIVITY_ICON = { payment: Wallet, user: UserPlus, report: ShieldAlert };
const ACTIVITY_COLOR = {
  payment: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-500/10',
  user: 'text-blue-600 bg-blue-50 dark:text-blue-400 dark:bg-blue-500/10',
  report: 'text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-500/10',
};

function relativeTime(iso: string) {
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  return `${Math.floor(diffHour / 24)} ngày trước`;
}

export default function AdminDashboardPage() {
  const { user } = useAuth();

  const widgets = useQuery({ queryKey: ['admin', 'dashboard', 'widgets'], queryFn: () => apiClient.get<DashboardWidgets>('/admin/dashboard/widgets') });
  const alerts = useQuery({ queryKey: ['admin', 'dashboard', 'alerts'], queryFn: () => apiClient.get<DashboardAlerts>('/admin/dashboard/alerts') });
  const activity = useQuery({ queryKey: ['admin', 'dashboard', 'activity'], queryFn: () => apiClient.get<RecentActivityEvent[]>('/admin/dashboard/recent-activity?limit=8') });
  const daily = useQuery({ queryKey: ['admin', 'analytics', 'daily'], queryFn: () => apiClient.get<DailyPageviewPoint[]>('/analytics/daily?days=30') });
  const devices = useQuery({ queryKey: ['admin', 'analytics', 'devices'], queryFn: () => apiClient.get<DeviceStat[]>('/analytics/devices?days=30') });
  const topPages = useQuery({ queryKey: ['admin', 'analytics', 'top-pages', 5], queryFn: () => apiClient.get<TopPageStat[]>('/analytics/top-pages?days=30&limit=5') });

  const totalDeviceViews = (devices.data ?? []).reduce((s, d) => s + d.count, 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800 dark:text-white">Chào {user?.fullName ?? user?.email} 👋</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Tổng quan quản trị hệ thống SpeedUp.</p>
      </div>

      {(alerts.data?.expiringSoon ?? 0) > 0 && (
        <a href="/admin/subscriptions" className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400">
          <Clock className="h-5 w-5 shrink-0" />
          <span className="flex-1">{alerts.data?.expiringSoon} gói thành viên sẽ hết hạn trong 7 ngày tới.</span>
        </a>
      )}
      {(alerts.data?.stuckPending ?? 0) > 0 && (
        <a href="/admin/payments" className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <span className="flex-1">{alerts.data?.stuckPending} giao dịch đang ở trạng thái &quot;Đang xử lý&quot; quá 24 giờ.</span>
        </a>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminCard className="p-5">
          <div className="mb-2 flex items-start justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Tổng học sinh</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <h2 className="font-mono text-2xl font-black text-slate-800 dark:text-white">{widgets.data?.studentCount.toLocaleString('vi-VN') ?? '—'}</h2>
          {widgets.data && (
            <span className="text-xs font-bold text-emerald-500">+{widgets.data.newStudentsThisWeek.toLocaleString('vi-VN')} tuần này</span>
          )}
        </AdminCard>
        <AdminCard className="p-5">
          <div className="mb-2 flex items-start justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Tổng giáo viên</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-100 text-purple-600 dark:bg-purple-900/50 dark:text-purple-400">
              <GraduationCap className="h-4 w-4" />
            </div>
          </div>
          <h2 className="font-mono text-2xl font-black text-slate-800 dark:text-white">{widgets.data?.teacherCount.toLocaleString('vi-VN') ?? '—'}</h2>
          {widgets.data && (
            <span className="text-xs font-bold text-emerald-500">+{widgets.data.newTeachersThisWeek.toLocaleString('vi-VN')} tuần này</span>
          )}
        </AdminCard>
        <AdminCard className="p-5">
          <div className="mb-2 flex items-start justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Tổng lớp học</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-400">
              <Presentation className="h-4 w-4" />
            </div>
          </div>
          <h2 className="font-mono text-2xl font-black text-slate-800 dark:text-white">{widgets.data?.classCount.toLocaleString('vi-VN') ?? '—'}</h2>
          {widgets.data && (
            <span className="text-xs font-bold text-emerald-500">+{widgets.data.newClassesThisWeek.toLocaleString('vi-VN')} tuần này</span>
          )}
        </AdminCard>
        <AdminCard className="p-5">
          <div className="mb-2 flex items-start justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Doanh thu tháng này</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <h2 className="font-mono text-2xl font-black text-slate-800 dark:text-white">
            {widgets.data ? widgets.data.revenueThisMonth.toLocaleString('vi-VN') : '—'}
            <span className="text-sm font-sans font-medium text-slate-400">đ</span>
          </h2>
          {widgets.data && (
            widgets.data.revenueGrowthPct === null ? (
              <span className="text-xs font-bold text-slate-400">Chưa có dữ liệu tháng trước</span>
            ) : (
              <span className={`text-xs font-bold ${widgets.data.revenueGrowthPct >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                {widgets.data.revenueGrowthPct >= 0 ? '+' : ''}
                {widgets.data.revenueGrowthPct.toFixed(1)}% vs tháng trước
              </span>
            )
          )}
        </AdminCard>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <AdminCard className="p-5 lg:col-span-7">
          <h2 className="mb-4 text-base font-bold text-slate-800 dark:text-white">Lượt truy cập 30 ngày gần nhất</h2>
          <div className="h-[260px]">
            {daily.data && (
              <Line
                data={{
                  labels: daily.data.map((d) => d.date.slice(5)),
                  datasets: [
                    {
                      data: daily.data.map((d) => d.count),
                      borderColor: '#4F46E5',
                      backgroundColor: 'rgba(79, 70, 229, 0.08)',
                      borderWidth: 2,
                      tension: 0.35,
                      fill: true,
                      pointRadius: 0,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: { x: { grid: { display: false } }, y: { beginAtZero: true } },
                }}
              />
            )}
          </div>
        </AdminCard>

        <div className="grid grid-cols-1 gap-6 lg:col-span-5">
          <AdminCard className="p-5">
            <h3 className="mb-3 text-sm font-bold text-slate-800 dark:text-white">Tỷ lệ thiết bị</h3>
            <div className="flex items-center gap-4">
              <div className="h-24 w-24 shrink-0">
                {devices.data && devices.data.length > 0 && (
                  <Doughnut
                    data={{
                      labels: devices.data.map((d) => DEVICE_LABEL[d.deviceType] ?? d.deviceType),
                      datasets: [{ data: devices.data.map((d) => d.count), backgroundColor: devices.data.map((d) => DEVICE_COLOR[d.deviceType] ?? '#94a3b8'), borderWidth: 0 }],
                    }}
                    options={{ responsive: true, maintainAspectRatio: false, cutout: '72%', plugins: { legend: { display: false } } }}
                  />
                )}
              </div>
              <div className="flex-1 space-y-2">
                {devices.data?.map((d) => (
                  <div key={d.deviceType} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                      <span className="h-2 w-2 rounded-full" style={{ background: DEVICE_COLOR[d.deviceType] ?? '#94a3b8' }} />
                      {DEVICE_LABEL[d.deviceType] ?? d.deviceType}
                    </div>
                    <span className="font-bold text-slate-800 dark:text-white">
                      {totalDeviceViews > 0 ? Math.round((d.count / totalDeviceViews) * 100) : 0}%
                    </span>
                  </div>
                ))}
                {devices.data?.length === 0 && <p className="text-xs text-slate-400">Chưa có dữ liệu.</p>}
              </div>
            </div>
          </AdminCard>

          <AdminCard className="flex-1 p-5">
            <h3 className="mb-3 text-sm font-bold text-slate-800 dark:text-white">Top 5 trang xem nhiều nhất</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[280px] text-xs">
                <tbody>
                  {topPages.data?.map((p, i) => (
                    <tr key={p.path}>
                      <td className="py-1.5 pr-2 font-mono text-slate-400">{i + 1}</td>
                      <td className="max-w-[10rem] truncate py-1.5 pr-2 font-mono text-indigo-600 dark:text-indigo-400">{p.path}</td>
                      <td className="py-1.5 text-right font-mono font-bold text-slate-800 dark:text-white">{p.views.toLocaleString('vi-VN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminCard>
        </div>
      </div>

      <AdminCard className="p-5">
        <h2 className="mb-4 text-base font-bold text-slate-800 dark:text-white">Hoạt động gần đây</h2>
        <div className="flex flex-col gap-3">
          {activity.data?.map((a, i) => {
            const Icon = ACTIVITY_ICON[a.kind];
            return (
              <div key={i} className="flex items-start gap-3">
                <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${ACTIVITY_COLOR[a.kind]}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <p className="text-sm text-slate-700 dark:text-slate-300">{a.text}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{relativeTime(a.time)}</p>
                </div>
              </div>
            );
          })}
          {activity.data?.length === 0 && <p className="text-sm text-slate-400">Chưa có hoạt động nào.</p>}
        </div>
      </AdminCard>
    </div>
  );
}
