'use client';

import type { QuestionDetail } from '@mathverse/shared-types';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { QuestionForm, type QuestionFormPayload } from '@/components/shared/question-form';
import { ApiError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { Loader } from '@/components/ui/loader';

export default function EditQuestionPage() {
  const params = useParams<{ id: string }>();
  const questionId = Number(params.id);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const question = useQuery({
    queryKey: queryKeys.questions.detail(questionId),
    queryFn: () => apiClient.get<QuestionDetail>(`/questions/${questionId}`),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: QuestionFormPayload) =>
      apiClient.patch(`/questions/${questionId}`, payload),
    onSuccess: () => router.push('/teacher/questions'),
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không lưu được câu hỏi'),
  });

  if (question.isLoading) return <Loader />;
  if (!question.data) return <p className="text-sm text-red-600">Không tìm thấy câu hỏi.</p>;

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
          Sửa câu hỏi #Q{questionId}
        </h1>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <QuestionForm
        initialValue={question.data}
        onSubmit={(payload) => updateMutation.mutate(payload)}
        isSubmitting={updateMutation.isPending}
      />
    </div>
  );
}
