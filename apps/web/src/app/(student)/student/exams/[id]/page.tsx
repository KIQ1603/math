'use client';

import { useParams } from 'next/navigation';
import { ExamFlow } from '@/components/shared/exam-flow';

export default function StudentExamPage() {
  const params = useParams<{ id: string }>();
  return <ExamFlow examId={Number(params.id)} backHref="/student/exams" />;
}
