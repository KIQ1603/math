'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AssignmentFlow } from '@/components/shared/assignment-flow';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ExamFlow } from '@/components/shared/exam-flow';

interface TakeFlowState {
  type: 'assignment' | 'exam';
  id: number;
}

interface TakeFlowContextValue {
  openAssignment: (id: number) => void;
  openExam: (id: number) => void;
}

const TakeFlowContext = createContext<TakeFlowContextValue | null>(null);

/** Opens the assignment/exam "take it" flow as a popup instead of navigating
 * to `/student/assignments/[id]` or `/student/exams/[id]` — same underlying
 * flow components, just presented as an overlay from wherever a list links
 * into one. Mounted once via `TakeFlowProvider` in the student layout. */
export function useTakeFlow() {
  const ctx = useContext(TakeFlowContext);
  if (!ctx) throw new Error('useTakeFlow must be used within TakeFlowProvider');
  return ctx;
}

export function TakeFlowProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TakeFlowState | null>(null);
  const pathname = usePathname();

  // A real route change (e.g. "Xem chi tiết bài làm" inside the popup, which
  // is a genuine Link to /student/.../review/[id]) means the student has
  // left this context — the popup must close instead of staying stacked on
  // top of the new page. Opening the popup itself never changes the path.
  useEffect(() => {
    setState(null);
  }, [pathname]);

  return (
    <TakeFlowContext.Provider
      value={{
        openAssignment: (id) => setState({ type: 'assignment', id }),
        openExam: (id) => setState({ type: 'exam', id }),
      }}
    >
      {children}
      <Dialog open={!!state} onOpenChange={(open) => !open && setState(null)}>
        <DialogContent className="max-h-[92vh] w-[95vw] max-w-3xl overflow-y-auto p-6 sm:p-8">
          {state?.type === 'assignment' && <AssignmentFlow assignmentId={state.id} />}
          {state?.type === 'exam' && <ExamFlow examId={state.id} />}
        </DialogContent>
      </Dialog>
    </TakeFlowContext.Provider>
  );
}
