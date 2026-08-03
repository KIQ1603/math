'use client';

import { ArrowLeft } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { ExamSubmissionReviewPanel } from '@/components/shared/exam-submission-review';

/** Deep-link target for a single past exam submission — reached both from
 * "Lịch sử làm bài" and from the "Lịch sử điểm" tab inside /student/exams.
 * Uses router.back() rather than a fixed href so it returns to whichever of
 * those the student actually came from, instead of always going to history. */
export default function ExamSubmissionReviewPage() {
  const params = useParams<{ submissionId: string }>();
  const submissionId = Number(params.submissionId);
  const router = useRouter();

  return (
    <div className="flex flex-col gap-4">
      <button
        onClick={() => router.back()}
        className="flex w-fit items-center gap-1.5 text-sm font-bold text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Quay lại
      </button>
      <ExamSubmissionReviewPanel submissionId={submissionId} />
    </div>
  );
}
