'use client';

import type { ClassSummary, ExamCategory, ExamSummary } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ApiError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';

function CreateExamDialog({ classes }: { classes: ClassSummary[] }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [classId, setClassId] = useState('');
  const CUSTOM_CATEGORY = '__custom__';
  const [examCategoryId, setExamCategoryId] = useState('');
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [error, setError] = useState<string | null>(null);

  const categories = useQuery({
    queryKey: ['lookups', 'exam-categories'],
    queryFn: () => apiClient.get<ExamCategory[]>('/admin/exam-categories'),
  });
  // Teachers only ever publish class-scoped exams — "Kho đề dùng chung"
  // (scope=library) has no class boundary, so any student tenant-wide could
  // see it; that's reserved for admin-configured content only.
  const filteredCategories = categories.data?.filter((c) => c.scope === 'class');
  const isCustomCategory = examCategoryId === CUSTOM_CATEGORY;

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post<ExamSummary>('/exams', {
        title,
        scope: 'class',
        classId: Number(classId),
        examCategoryId: isCustomCategory ? undefined : Number(examCategoryId),
        customCategoryName: isCustomCategory ? customCategoryName : undefined,
        durationMinutes: Number(durationMinutes),
      }),
    onSuccess: (exam) => {
      queryClient.invalidateQueries({ queryKey: ['exams'] });
      setOpen(false);
      router.push(`/teacher/exams/${exam.id}`);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không tạo được đề thi'),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700">
          <Plus className="h-4 w-4" /> Tạo đề thi
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tạo đề thi mới</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Tiêu đề</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Lớp</label>
            <Select value={classId} onChange={(e) => setClassId(e.target.value)} required>
              <option value="" disabled>
                Chọn lớp
              </option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Loại đề</label>
            <Select
              value={examCategoryId}
              onChange={(e) => setExamCategoryId(e.target.value)}
              required
            >
              <option value="" disabled>
                Chọn loại đề
              </option>
              {filteredCategories?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              <option value={CUSTOM_CATEGORY}>+ Tự đặt tên loại đề</option>
            </Select>
            {isCustomCategory && (
              <Input
                value={customCategoryName}
                onChange={(e) => setCustomCategoryName(e.target.value)}
                placeholder="VD: Kiểm tra miệng, Ôn tập cuối chương..."
                required
              />
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Thời gian làm bài (phút)</label>
            <Input
              type="number"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              required
              min={1}
            />
          </div>
          <p className="text-xs text-slate-500">
            Đề sẽ được lưu ở dạng <strong>Nháp</strong> sau khi tạo — học sinh lớp đã chọn chỉ thấy
            được đề khi bạn vào trang chi tiết và bấm &quot;Công bố đề&quot;.
          </p>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Đang tạo...' : 'Tạo & soạn đề'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function TeacherExamsPage() {
  const classes = useQuery({
    queryKey: queryKeys.classes.mine(),
    queryFn: () => apiClient.get<ClassSummary[]>('/classes/mine'),
  });

  const exams = useQuery({
    queryKey: queryKeys.exams.list({ mine: true }),
    queryFn: () => apiClient.get<ExamSummary[]>('/exams?mine=true'),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-800 md:text-3xl">Đề thi</h1>
          <p className="mt-1 text-sm text-slate-500">
            Import câu hỏi vào đề, có thể bật random cho mỗi học sinh.
          </p>
        </div>
        {classes.data && <CreateExamDialog classes={classes.data} />}
      </div>

      {exams.data && exams.data.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
          Chưa có đề thi nào.
        </p>
      )}

      {exams.data && exams.data.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 md:text-xs">
                  <th className="p-4 font-bold">Tiêu đề</th>
                  <th className="p-4 font-bold">Loại đề</th>
                  <th className="p-4 font-bold">Phạm vi</th>
                  <th className="p-4 font-bold">Số câu</th>
                  <th className="p-4 font-bold">Trạng thái</th>
                  <th className="p-4 text-right font-bold">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {exams.data.map((e) => (
                  <tr key={e.id} className="transition-colors hover:bg-slate-50/50">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                          <FileText className="h-4 w-4" />
                        </div>
                        <span className="font-bold text-slate-800">{e.title}</span>
                      </div>
                    </td>
                    <td className="p-4 text-slate-600">{e.categoryName ?? '—'}</td>
                    <td className="p-4 text-slate-600">
                      {e.scope === 'class' ? 'Đề lớp' : 'Kho đề chung'}
                    </td>
                    <td className="p-4 text-slate-600">{e.questionCount ?? 0} câu</td>
                    <td className="p-4">
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-1 text-[10px] font-bold uppercase',
                          e.status === 'published'
                            ? 'bg-emerald-50 text-emerald-600'
                            : e.status === 'closed'
                              ? 'bg-slate-100 text-slate-500'
                              : 'bg-amber-50 text-amber-600',
                        )}
                      >
                        {e.status === 'published'
                          ? 'Đã công bố'
                          : e.status === 'closed'
                            ? 'Đã đóng'
                            : 'Nháp'}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <Link
                        href={`/teacher/exams/${e.id}`}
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
