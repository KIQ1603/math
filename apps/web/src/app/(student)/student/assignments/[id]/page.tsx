'use client';

import { useParams } from 'next/navigation';
import { AssignmentFlow } from '@/components/shared/assignment-flow';

export default function StudentAssignmentDetailPage() {
  const params = useParams<{ id: string }>();
  return <AssignmentFlow assignmentId={Number(params.id)} backHref="/student/exams" />;
}
