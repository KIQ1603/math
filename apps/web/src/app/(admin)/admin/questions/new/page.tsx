'use client';

import { useMutation } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { QuestionForm, type QuestionFormPayload } from '@/components/shared/question-form';
import { ApiError, apiClient } from '@/lib/api-client';

export default function NewSystemQuestionPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMutation({
    // ownerScope='system' hard-set here — this page only ever creates
    // system-wide questions (đúng RULE NỀN TẢNG), never a private teacher one.
    mutationFn: (payload: QuestionFormPayload) =>
      apiClient.post('/questions', { ...payload, ownerScope: 'system' }),
    onSuccess: () => router.push('/admin/questions'),
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không tạo được câu hỏi'),
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/admin/questions"
          className="mb-2 flex w-fit items-center gap-1 text-xs font-medium text-slate-400 transition-colors hover:text-indigo-600 dark:hover:text-indigo-400"
        >
          <ChevronLeft className="h-3 w-3" /> Ngân hàng câu hỏi
        </Link>
        <h1 className="text-xl font-bold text-slate-800 dark:text-white">Tạo câu hỏi hệ thống</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          owner_scope = system — mọi giáo viên và học sinh đều đọc được, chỉ admin sửa/xóa.
        </p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <QuestionForm
        onSubmit={(payload) => createMutation.mutate(payload)}
        isSubmitting={createMutation.isPending}
      />
    </div>
  );
}
