'use client';

import type { AssignmentSummary } from '@mathverse/shared-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { ApiError, apiClient } from '@/lib/api-client';

/** Shared by the standalone "Bài tập" page and the class-detail Assignments
 * tab. When `onCreated` is passed (class-detail usage), creation keeps the
 * teacher right where they were instead of forcing a navigation away — the
 * default (no `onCreated`) still redirects to the assignment's question
 * editor, matching the standalone page's original behavior. */
export function CreateAssignmentDialog({
  classId,
  onCreated,
  triggerLabel = 'Giao bài tập',
}: {
  classId: number;
  onCreated?: (assignment: AssignmentSummary) => void;
  triggerLabel?: string;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [allowLateSubmit, setAllowLateSubmit] = useState(false);
  const [maxAttempts, setMaxAttempts] = useState('1');
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post<AssignmentSummary>('/assignments', {
        classId,
        title,
        description: description || undefined,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
        durationMinutes: durationMinutes ? Number(durationMinutes) : undefined,
        allowLateSubmit,
        maxAttempts: maxAttempts ? Number(maxAttempts) : null,
      }),
    onSuccess: (assignment) => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
      setOpen(false);
      setTitle('');
      setDescription('');
      setDueDate('');
      setDurationMinutes('');
      setAllowLateSubmit(false);
      setMaxAttempts('1');
      if (onCreated) onCreated(assignment);
      else router.push(`/teacher/assignments/${assignment.id}`);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Không tạo được bài tập'),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700">
          <Plus className="h-4 w-4" /> {triggerLabel}
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tạo bài tập mới</DialogTitle>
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
            <label className="text-sm font-medium">Mô tả</label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Hạn nộp</label>
            <Input
              type="datetime-local"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Thời lượng làm bài đề xuất (phút)</label>
            <Input
              type="number"
              min={1}
              placeholder="Ví dụ: 45"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">
              Số lần làm tối đa (để trống = không giới hạn)
            </label>
            <Input
              type="number"
              min={1}
              placeholder="VD: 1"
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={allowLateSubmit}
              onChange={(e) => setAllowLateSubmit(e.target.checked)}
            />
            Cho phép nộp muộn
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Đang tạo...' : 'Tạo & soạn câu hỏi'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
