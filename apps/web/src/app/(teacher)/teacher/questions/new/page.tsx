'use client';

import { useMutation } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { QuestionForm, type QuestionFormPayload } from '@/components/shared/question-form';
import { ApiError, apiClient } from '@/lib/api-client';

export default function NewQuestionPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (payload: QuestionFormPayload) => apiClient.post('/questions', payload),
    onSuccess: () => router.push('/teacher/questions'),
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không tạo được câu hỏi'),
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/teacher/questions"
          className="mb-2 flex w-fit items-center gap-1 text-xs font-medium text-slate-400 transition-colors hover:text-indigo-600"
        >
          <ChevronLeft className="h-3 w-3" /> Ngân hàng câu hỏi
        </Link>
        <h1 className="text-2xl font-black tracking-tight text-slate-800 md:text-3xl">
          Soạn câu hỏi mới
        </h1>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <QuestionForm
        onSubmit={(payload) => createMutation.mutate(payload)}
        isSubmitting={createMutation.isPending}
      />
    </div>
  );
}
