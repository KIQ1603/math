'use client';

import type { ExamCategory, ExamSummary, Grade } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardPlus } from 'lucide-react';
import Link from 'next/link';
import { AdminBadge, AdminButton, AdminCard, AdminInput, AdminSelect } from '@/components/shared/admin-ui';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useSessionState } from '@/lib/use-session-state';

export default function AdminExamsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useSessionState('mv:filters:admin-exams:search', '');
  const [categoryId, setCategoryId] = useSessionState('mv:filters:admin-exams:category', 'all');
  const [gradeId, setGradeId] = useSessionState('mv:filters:admin-exams:grade', 'all');
  const [status, setStatus] = useSessionState('mv:filters:admin-exams:status', 'all');

  const exams = useQuery({
    queryKey: queryKeys.exams.list({ scope: 'library' }),
    queryFn: () => apiClient.get<ExamSummary[]>('/exams?scope=library'),
  });
  const categories = useQuery({
    queryKey: ['admin', 'exam-categories'],
    queryFn: () => apiClient.get<ExamCategory[]>('/admin/exam-categories'),
  });
  const grades = useQuery({ queryKey: ['lookups', 'grades'], queryFn: () => apiClient.get<Grade[]>('/grades') });
  const gradeById = new Map((grades.data ?? []).map((g) => [g.id, g]));

  const toggleHide = useMutation({
    mutationFn: (vars: { id: number; newStatus: 'published' | 'closed' }) =>
      apiClient.patch(`/exams/${vars.id}/status`, { status: vars.newStatus }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exams'] }),
  });

  const filtered = (exams.data ?? []).filter((e) => {
    if (search && !e.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (categoryId !== 'all' && String(e.examCategoryId) !== categoryId) return false;
    if (gradeId !== 'all' && String(e.gradeId) !== gradeId) return false;
    if (status !== 'all' && e.status !== status) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-xl font-bold text-slate-800 dark:text-white">Kho đề thi hệ thống</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            scope = library — đề dùng chung toàn hệ thống, không giới hạn theo lớp.
          </p>
        </div>
        <Link href="/admin/exams/new">
          <AdminButton>
            <ClipboardPlus className="h-4 w-4" /> Tạo đề thi hệ thống
          </AdminButton>
        </Link>
      </div>

      <AdminCard className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <AdminInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tiêu đề đề thi..." className="flex-1" />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <AdminSelect value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="all">Loại đề</option>
            {categories.data?.filter((c) => c.scope === 'library').map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </AdminSelect>
          <AdminSelect value={gradeId} onChange={(e) => setGradeId(e.target.value)}>
            <option value="all">Khối lớp</option>
            {grades.data?.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </AdminSelect>
          <AdminSelect value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Trạng thái</option>
            <option value="draft">Nháp</option>
            <option value="published">Đã công bố</option>
            <option value="closed">Đã đóng</option>
          </AdminSelect>
        </div>
      </AdminCard>

      <AdminCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
                <th className="p-4 font-bold">Tiêu đề</th>
                <th className="p-4 font-bold">Khối lớp</th>
                <th className="p-4 font-bold">Trường nguồn</th>
                <th className="p-4 font-bold">Số câu</th>
                <th className="p-4 font-bold">Trạng thái</th>
                <th className="p-4 text-right font-bold">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filtered.map((e) => (
                <tr key={e.id}>
                  <td className="p-4 font-bold text-slate-800 dark:text-white">{e.title}</td>
                  <td className="p-4 text-slate-600 dark:text-slate-300">{gradeById.get(e.gradeId ?? -1)?.name ?? '—'}</td>
                  <td className="p-4 text-slate-600 dark:text-slate-300">{e.sourceSchool ?? '—'}</td>
                  <td className="p-4 text-slate-600 dark:text-slate-300">{e.questionCount ?? 0} câu</td>
                  <td className="p-4">
                    <AdminBadge variant={e.status === 'published' ? 'success' : e.status === 'closed' ? 'muted' : 'warning'}>
                      {e.status === 'published' ? 'Đã công bố' : e.status === 'closed' ? 'Đã đóng' : 'Nháp'}
                    </AdminBadge>
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <Link href={`/admin/exams/${e.id}`} className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                        Sửa
                      </Link>
                      {e.status !== 'draft' && (
                        <button
                          onClick={() => toggleHide.mutate({ id: e.id, newStatus: e.status === 'closed' ? 'published' : 'closed' })}
                          className="text-xs font-bold text-slate-500 dark:text-slate-400"
                        >
                          {e.status === 'closed' ? 'Mở lại' : 'Ẩn'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-sm text-slate-400">
                    Không có đề thi phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </div>
  );
}
