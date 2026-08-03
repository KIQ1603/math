'use client';

import { ArrowLeft } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { AssignmentSubmissionReviewPanel } from '@/components/shared/assignment-submission-review';

/** Deep-link target for a single past assignment submission — reached from
 * "Lịch sử làm bài", independent of the assignment's own page (which only
 * shows a graded/pending badge, no per-question breakdown). Uses
 * router.back() so it returns to wherever the student actually came from. */
export default function AssignmentSubmissionReviewPage() {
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
      <AssignmentSubmissionReviewPanel submissionId={submissionId} />
    </div>
  );
}
