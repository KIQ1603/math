'use client';

import type { ExamCategory, ExamSummary, Grade } from '@mathverse/shared-types';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AdminButton, AdminCard, AdminInput, AdminSelect } from '@/components/shared/admin-ui';
import { ApiError, apiClient } from '@/lib/api-client';

export default function NewSystemExamPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [gradeId, setGradeId] = useState('');
  const [examCategoryId, setExamCategoryId] = useState('');
  const [sourceSchool, setSourceSchool] = useState('');
  const [schoolYear, setSchoolYear] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [isPremium, setIsPremium] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const grades = useQuery({ queryKey: ['lookups', 'grades'], queryFn: () => apiClient.get<Grade[]>('/grades') });
  const categories = useQuery({
    queryKey: ['admin', 'exam-categories'],
    queryFn: () => apiClient.get<ExamCategory[]>('/admin/exam-categories'),
  });
  // Only scope=library categories (hsg/olympic/tuyen_sinh_lop_10/de_tham_khao) —
  // scope=class ones are the teacher's own per-lớp kiểm tra buckets, not this bank.
  const libraryCategories = categories.data?.filter((c) => c.scope === 'library');
  const selectedCategory = libraryCategories?.find((c) => c.id === Number(examCategoryId));
  const isTuyenSinh = selectedCategory?.code === 'tuyen_sinh_lop_10';

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post<ExamSummary>('/exams', {
        title,
        scope: 'library',
        gradeId: Number(gradeId),
        examCategoryId: Number(examCategoryId),
        sourceSchool: isTuyenSinh && sourceSchool ? sourceSchool : undefined,
        schoolYear: isTuyenSinh && schoolYear ? schoolYear : undefined,
        durationMinutes: Number(durationMinutes),
        isPremium,
      }),
    onSuccess: (exam) => router.push(`/admin/exams/${exam.id}`),
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không tạo được đề thi'),
  });

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <div>
        <Link
          href="/admin/exams"
          className="mb-2 flex w-fit items-center gap-1 text-xs font-medium text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
        >
          <ChevronLeft className="h-3 w-3" /> Kho đề thi hệ thống
        </Link>
        <h1 className="text-xl font-bold text-slate-800 dark:text-white">Tạo đề thi hệ thống</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          scope = library — không giới hạn theo lớp học, chọn câu hỏi và bật random ở bước tiếp theo.
        </p>
      </div>

      <AdminCard className="flex flex-col gap-4 p-5">
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
            Tiêu đề
          </label>
          <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
            Khối lớp <span className="text-red-500">*</span>
          </label>
          <AdminSelect value={gradeId} onChange={(e) => setGradeId(e.target.value)} required>
            <option value="" disabled>
              Chọn khối lớp
            </option>
            {grades.data?.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </AdminSelect>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
            Loại đề (scope=library) <span className="text-red-500">*</span>
          </label>
          <AdminSelect value={examCategoryId} onChange={(e) => setExamCategoryId(e.target.value)} required>
            <option value="" disabled>
              Chọn loại đề
            </option>
            {libraryCategories?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </AdminSelect>
        </div>
        {isTuyenSinh && (
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 dark:border-indigo-500/20 dark:bg-indigo-500/10">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                Trường nguồn
              </label>
              <AdminInput value={sourceSchool} onChange={(e) => setSourceSchool(e.target.value)} placeholder="VD: THPT Chuyên Hà Nội - Amsterdam" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                Năm học
              </label>
              <AdminInput value={schoolYear} onChange={(e) => setSchoolYear(e.target.value)} placeholder="VD: 2025-2026" />
            </div>
          </div>
        )}
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
            Thời gian làm bài (phút)
          </label>
          <AdminInput
            type="number"
            min={1}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
            Gói
          </label>
          <AdminSelect value={isPremium ? 'premium' : 'free'} onChange={(e) => setIsPremium(e.target.value === 'premium')}>
            <option value="premium">Premium</option>
            <option value="free">Miễn phí</option>
          </AdminSelect>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <AdminButton
          onClick={() => createMutation.mutate()}
          disabled={!title.trim() || !gradeId || !examCategoryId || createMutation.isPending}
        >
          Tạo & soạn đề
        </AdminButton>
      </AdminCard>
    </div>
  );
}
