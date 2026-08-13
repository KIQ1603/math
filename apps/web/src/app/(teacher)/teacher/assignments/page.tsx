'use client';

import type { AssignmentSummary, ClassSummary } from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { CreateAssignmentDialog } from '@/components/shared/create-assignment-dialog';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useSessionState } from '@/lib/use-session-state';
import { cn } from '@/lib/utils';

const STATUS_STYLE: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-500',
  published: 'bg-emerald-50 text-emerald-600',
  closed: 'bg-amber-50 text-amber-600',
};
const STATUS_LABEL: Record<string, string> = {
  draft: 'Nháp',
  published: 'Đã giao',
  closed: 'Đã đóng',
};

export default function TeacherAssignmentsPage() {
  const [classId, setClassId] = useSessionState<number | null>('mv:filters:teacher-assignments:class', null);

  const classes = useQuery({
    queryKey: queryKeys.classes.mine(),
    queryFn: () => apiClient.get<ClassSummary[]>('/classes/mine'),
  });
  const activeClassId = classId ?? classes.data?.[0]?.id ?? null;

  const assignments = useQuery({
    queryKey: queryKeys.assignments.list(activeClassId ?? 0),
    queryFn: () => apiClient.get<AssignmentSummary[]>(`/assignments?classId=${activeClassId}`),
    enabled: !!activeClassId,
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-800 md:text-3xl">Bài tập</h1>
          <p className="mt-1 text-sm text-slate-500">Giao bài tập cho lớp và chấm điểm.</p>
        </div>
        {activeClassId && <CreateAssignmentDialog classId={activeClassId} />}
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

      {classes.data && classes.data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
          Bạn chưa có lớp học nào. Hãy tạo lớp trước.
        </p>
      )}

      {assignments.data && assignments.data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
          Chưa có bài tập nào cho lớp này.
        </p>
      )}

      {assignments.data && assignments.data.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 md:text-xs">
                  <th className="p-4 font-bold">Tiêu đề</th>
                  <th className="p-4 font-bold">Số câu</th>
                  <th className="p-4 font-bold">Hạn nộp</th>
                  <th className="p-4 font-bold">Trạng thái</th>
                  <th className="p-4 text-right font-bold">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {assignments.data.map((a) => (
                  <tr key={a.id} className="transition-colors hover:bg-slate-50/50">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                          <ClipboardList className="h-4 w-4" />
                        </div>
                        <span className="font-bold text-slate-800">{a.title}</span>
                      </div>
                    </td>
                    <td className="p-4 text-slate-600">{a.questionCount ?? 0} câu</td>
                    <td className="p-4 text-slate-600">
                      {a.dueDate ? new Date(a.dueDate).toLocaleString('vi-VN') : '—'}
                    </td>
                    <td className="p-4">
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-1 text-[10px] font-bold uppercase',
                          STATUS_STYLE[a.status],
                        )}
                      >
                        {STATUS_LABEL[a.status]}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <Link
                        href={`/teacher/assignments/${a.id}`}
                        className="inline-flex rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm transition-colors hover:border-indigo-300 hover:text-indigo-600"
                      >
                        Xem chi tiết
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
