'use client';

import { ArrowLeft } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { PracticeAttemptReviewPanel } from '@/components/shared/practice-attempt-review';

/** Deep-link target for a single past practice attempt — reached from "Lịch
 * sử làm bài", independent of the practice set's own briefing page (which
 * only ever shows the "start a new attempt" screen). Uses router.back() so
 * it returns to wherever the student actually came from. */
export default function PracticeAttemptReviewPage() {
  const params = useParams<{ attemptId: string }>();
  const attemptId = Number(params.attemptId);
  const router = useRouter();

  return (
    <div className="flex flex-col gap-4">
      <button
        onClick={() => router.back()}
        className="flex w-fit items-center gap-1.5 text-sm font-bold text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Quay lại
      </button>
      <PracticeAttemptReviewPanel attemptId={attemptId} />
    </div>
  );
}
