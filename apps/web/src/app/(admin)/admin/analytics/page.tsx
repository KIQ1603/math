'use client';

import type { AnalyticsSummary, ConversionFunnel, TopPageStat } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { FileDown } from 'lucide-react';
import { useState } from 'react';
import { AdminButton, AdminCard, AdminSelect } from '@/components/shared/admin-ui';
import { apiClient } from '@/lib/api-client';

export default function AdminAnalyticsPage() {
  const [days, setDays] = useState('30');

  const summary = useQuery({
    queryKey: ['admin', 'analytics', 'summary', days],
    queryFn: () => apiClient.get<AnalyticsSummary>(`/analytics/summary?days=${days}`),
  });
  const topPages = useQuery({
    queryKey: ['admin', 'analytics', 'top-pages', days],
    queryFn: () => apiClient.get<TopPageStat[]>(`/analytics/top-pages?days=${days}&limit=20`),
  });
  const funnel = useQuery({
    queryKey: ['admin', 'analytics', 'funnel', days],
    queryFn: () => apiClient.get<ConversionFunnel>(`/analytics/funnel?days=${days}`),
  });

  function exportCsv() {
    const header = 'path,views\n';
    const rows = (topPages.data ?? []).map((p) => `${p.path},${p.views}`).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'page_views_export.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const registerRate = funnel.data && funnel.data.landingViews > 0
    ? ((funnel.data.registeredCount / funnel.data.landingViews) * 100).toFixed(1)
    : '0';
  const purchaseRate = funnel.data && funnel.data.registeredCount > 0
    ? ((funnel.data.purchasedCount / funnel.data.registeredCount) * 100).toFixed(1)
    : '0';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-xl font-bold text-slate-800 dark:text-white">Phân tích lượt truy cập (page_views)</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Dữ liệu ghi từ <code className="font-mono">POST /analytics/pageview</code>, gọi ngầm mỗi lần chuyển trang trên toàn hệ thống.
          </p>
        </div>
        <AdminSelect value={days} onChange={(e) => setDays(e.target.value)} className="w-auto">
          <option value="7">7 ngày gần nhất</option>
          <option value="30">30 ngày gần nhất</option>
          <option value="90">90 ngày gần nhất</option>
        </AdminSelect>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <AdminCard className="p-4">
          <span className="text-xs font-bold uppercase text-slate-400">Tổng lượt xem</span>
          <h3 className="mt-1 font-mono text-2xl font-black text-slate-800 dark:text-white">{summary.data?.totalViews.toLocaleString('vi-VN') ?? '—'}</h3>
        </AdminCard>
        <AdminCard className="p-4">
          <span className="text-xs font-bold uppercase text-slate-400">Khách chưa đăng nhập</span>
          <h3 className="mt-1 font-mono text-2xl font-black text-slate-800 dark:text-white">{summary.data?.guestViews.toLocaleString('vi-VN') ?? '—'}</h3>
        </AdminCard>
        <AdminCard className="p-4">
          <span className="text-xs font-bold uppercase text-slate-400">Người dùng đã đăng nhập</span>
          <h3 className="mt-1 font-mono text-2xl font-black text-slate-800 dark:text-white">{summary.data?.loggedInViews.toLocaleString('vi-VN') ?? '—'}</h3>
        </AdminCard>
        <AdminCard className="p-4">
          <span className="text-xs font-bold uppercase text-slate-400">Số trang khác nhau</span>
          <h3 className="mt-1 font-mono text-2xl font-black text-slate-800 dark:text-white">{summary.data?.distinctPathCount ?? '—'}</h3>
        </AdminCard>
      </div>

      <AdminCard className="p-5">
        <h2 className="mb-4 text-base font-bold text-slate-800 dark:text-white">Phễu chuyển đổi cơ bản</h2>
        <div className="flex flex-col items-stretch gap-3 sm:flex-row">
          <div className="flex-1 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 text-center dark:border-indigo-500/20 dark:bg-indigo-500/10">
            <p className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Xem trang chủ</p>
            <p className="mt-1 font-mono text-2xl font-black text-indigo-600 dark:text-indigo-400">{funnel.data?.landingViews ?? '—'}</p>
          </div>
          <div className="flex items-center justify-center text-slate-300 dark:text-slate-600">→</div>
          <div className="flex-1 rounded-xl border border-cyan-200 bg-cyan-50/50 p-4 text-center dark:border-cyan-500/20 dark:bg-cyan-500/10">
            <p className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Đăng ký tài khoản</p>
            <p className="mt-1 font-mono text-2xl font-black text-slate-800 dark:text-white">{funnel.data?.registeredCount ?? '—'}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{registerRate}% từ trang chủ</p>
          </div>
          <div className="flex items-center justify-center text-slate-300 dark:text-slate-600">→</div>
          <div className="flex-1 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-center dark:border-emerald-500/20 dark:bg-emerald-500/10">
            <p className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Mua gói thành viên</p>
            <p className="mt-1 font-mono text-2xl font-black text-emerald-600 dark:text-emerald-400">{funnel.data?.purchasedCount ?? '—'}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{purchaseRate}% từ đăng ký</p>
          </div>
        </div>
      </AdminCard>

      <AdminCard className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 p-4 dark:border-slate-700">
          <h2 className="text-base font-bold text-slate-800 dark:text-white">Chi tiết lượt truy cập theo trang</h2>
          <AdminButton variant="outline" size="sm" onClick={exportCsv}>
            <FileDown className="h-4 w-4" /> Xuất CSV
          </AdminButton>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[500px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
                <th className="p-4 font-bold">Đường dẫn (path)</th>
                <th className="p-4 text-right font-bold">Lượt xem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {topPages.data?.map((p) => (
                <tr key={p.path}>
                  <td className="p-4 font-mono text-indigo-600 dark:text-indigo-400">{p.path}</td>
                  <td className="p-4 text-right font-mono font-bold text-slate-800 dark:text-white">{p.views.toLocaleString('vi-VN')}</td>
                </tr>
              ))}
              {topPages.data?.length === 0 && (
                <tr>
                  <td colSpan={2} className="p-8 text-center text-sm text-slate-400">Chưa có dữ liệu lượt truy cập.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </div>
  );
}
