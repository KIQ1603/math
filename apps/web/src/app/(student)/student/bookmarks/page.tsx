'use client';

import type { BookmarkedQuestion, LessonSummary } from '@mathverse/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, BookOpen, ChevronDown, Eye, Search } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { MathContent } from '@/components/shared/math-content';
import { apiClient } from '@/lib/api-client';
import { useSessionState } from '@/lib/use-session-state';
import { cn } from '@/lib/utils';

type TabKey = 'questions' | 'lessons';

const TYPE_LABEL: Record<string, string> = {
  single_choice: 'Chọn 1 đáp án',
  multiple_choice: 'Chọn nhiều đáp án',
  true_false: 'Đúng / Sai',
  short_answer: 'Điền đáp số',
  grid_in: 'Điền theo ô',
  essay: 'Tự luận',
};
const TYPE_TINT: Record<string, string> = {
  single_choice: 'bg-blue-100 text-blue-700',
  multiple_choice: 'bg-purple-100 text-purple-700',
  true_false: 'bg-teal-100 text-teal-700',
  short_answer: 'bg-indigo-100 text-indigo-700',
  grid_in: 'bg-cyan-100 text-cyan-700',
  essay: 'bg-gray-800 text-white',
};
const DIFFICULTY_TINT: Record<string, string> = {
  nhan_biet: 'bg-emerald-100 text-emerald-700',
  thong_hieu: 'bg-yellow-100 text-yellow-700',
  van_dung: 'bg-orange-100 text-orange-700',
  van_dung_cao: 'bg-red-100 text-red-700',
};

function QuestionBookmarkCard({
  question,
  onUnbookmark,
  unbookmarking,
}: {
  question: BookmarkedQuestion;
  onUnbookmark: () => void;
  unbookmarking: boolean;
}) {
  const [showSolution, setShowSolution] = useState(false);

  return (
    <div className="flex flex-col rounded-2xl border border-line bg-card p-5 shadow-sm transition-all hover:border-accent/40 hover:shadow-md">
      <div className="mb-3 flex items-start justify-between gap-3 border-b border-line pb-3">
        <div className="flex flex-wrap gap-2">
          <span
            className={cn(
              'rounded px-2 py-0.5 text-[10px] font-bold uppercase',
              TYPE_TINT[question.questionType.code],
            )}
          >
            {TYPE_LABEL[question.questionType.code]}
          </span>
          <span
            className={cn(
              'rounded px-2 py-0.5 text-[10px] font-bold uppercase',
              DIFFICULTY_TINT[question.difficultyLevel.code] ?? 'bg-bg2 text-muted',
            )}
          >
            {question.difficultyLevel.name}
          </span>
        </div>
        <button
          onClick={onUnbookmark}
          disabled={unbookmarking}
          className="-m-2 shrink-0 p-2 text-amber-500 transition-transform hover:scale-110"
          title="Bỏ lưu câu hỏi"
        >
          <Bookmark className="h-6 w-6 fill-amber-500" />
        </button>
      </div>

      <div className="mb-4 flex-1 text-sm leading-relaxed text-ink md:text-base">
        <MathContent text={question.content} />
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
        <span className="flex items-center gap-1 text-xs font-medium text-muted">
          Lưu ngày {new Date(question.bookmarkedAt).toLocaleDateString('vi-VN')}
        </span>
        <button
          onClick={() => setShowSolution((v) => !v)}
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-bg2 px-4 py-2 text-xs font-bold text-ink transition-colors hover:bg-line/40"
        >
          Xem lời giải
          <ChevronDown
            className={cn('h-3.5 w-3.5 transition-transform', showSolution && 'rotate-180')}
          />
        </button>
      </div>
      {showSolution && (
        <div className="mt-3 rounded-xl bg-bg2 p-4 text-sm text-muted">
          {question.solution ? (
            <MathContent text={question.solution} />
          ) : (
            <span className="italic">Lời giải chưa được công khai.</span>
          )}
        </div>
      )}
    </div>
  );
}

function QuestionBookmarksTab() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useSessionState('mv:filters:bookmarks-questions:search', '');
  const [typeFilter, setTypeFilter] = useSessionState('mv:filters:bookmarks-questions:type', 'all');
  const [difficultyFilter, setDifficultyFilter] = useSessionState(
    'mv:filters:bookmarks-questions:difficulty',
    'all',
  );

  const bookmarks = useQuery({
    queryKey: ['questions', 'bookmarks', 'mine'],
    queryFn: () => apiClient.get<BookmarkedQuestion[]>('/questions/bookmarks/mine'),
  });

  const toggleMutation = useMutation({
    mutationFn: (questionId: number) => apiClient.post(`/questions/${questionId}/bookmark`),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['questions', 'bookmarks', 'mine'] }),
  });

  const filtered = useMemo(() => {
    let list = bookmarks.data ?? [];
    if (typeFilter !== 'all') list = list.filter((q) => q.questionType.code === typeFilter);
    if (difficultyFilter !== 'all') {
      list = list.filter((q) => q.difficultyLevel.code === difficultyFilter);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((item) => item.content.toLowerCase().includes(q));
    }
    return list;
  }, [bookmarks.data, typeFilter, difficultyFilter, search]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-muted">
          Ngân hàng câu hỏi cá nhân giúp bạn ôn tập lại các dạng bài khó, hay sai.
        </p>
        {bookmarks.data && bookmarks.data.length > 0 && (
          <span className="flex shrink-0 items-center gap-1.5 rounded-xl bg-accent/10 px-4 py-2 text-xs font-bold text-accent-ink">
            <Bookmark className="h-4 w-4 fill-accent text-accent" /> Đã lưu: {bookmarks.data.length}{' '}
            câu
          </span>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-2 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm nội dung câu hỏi..."
            className="w-full bg-transparent py-2.5 pl-10 pr-4 text-sm font-medium text-ink outline-none"
          />
        </div>
        <div className="flex gap-2 px-2 pb-2 sm:border-l sm:border-line sm:pb-0 sm:pl-3">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="cursor-pointer bg-transparent text-sm font-bold text-ink outline-none"
          >
            <option value="all">Tất cả loại câu</option>
            {Object.entries(TYPE_LABEL).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="cursor-pointer bg-transparent text-sm font-bold text-ink outline-none"
          >
            <option value="all">Tất cả mức độ</option>
            <option value="nhan_biet">Nhận biết</option>
            <option value="thong_hieu">Thông hiểu</option>
            <option value="van_dung">Vận dụng</option>
            <option value="van_dung_cao">Vận dụng cao</option>
          </select>
        </div>
      </div>

      {bookmarks.isLoading && <p className="text-sm text-muted">Đang tải...</p>}
      {bookmarks.data?.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
          Bạn chưa lưu câu hỏi nào. Nhấn biểu tượng lưu ở mỗi câu hỏi khi làm bài để thêm vào đây.
        </p>
      )}
      {bookmarks.data && bookmarks.data.length > 0 && filtered.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
          Không tìm thấy câu hỏi phù hợp.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filtered.map((q) => (
          <QuestionBookmarkCard
            key={q.id}
            question={q}
            onUnbookmark={() => toggleMutation.mutate(q.id)}
            unbookmarking={toggleMutation.isPending && toggleMutation.variables === q.id}
          />
        ))}
      </div>
    </div>
  );
}

function LessonBookmarksTab() {
  const queryClient = useQueryClient();

  const bookmarks = useQuery({
    queryKey: ['lessons', 'bookmarks', 'mine'],
    queryFn: () => apiClient.get<LessonSummary[]>('/lessons/bookmarks/mine'),
  });

  const toggleMutation = useMutation({
    mutationFn: (lessonId: number) => apiClient.post(`/lessons/${lessonId}/bookmark`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lessons', 'bookmarks', 'mine'] }),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-muted">Các bài học bạn đã đánh dấu để xem lại sau.</p>
        {bookmarks.data && bookmarks.data.length > 0 && (
          <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-sm font-bold text-blue-600">
            <Bookmark className="h-4 w-4 fill-blue-600" /> Đã lưu: {bookmarks.data.length} bài
          </span>
        )}
      </div>

      {bookmarks.isLoading && <p className="text-sm text-muted">Đang tải...</p>}
      {bookmarks.data?.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
          Bạn chưa lưu bài học nào. Mở một bài học và nhấn biểu tượng lưu để thêm vào đây.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {bookmarks.data?.map((lesson) => (
          <div
            key={lesson.id}
            className="group flex flex-col gap-3 rounded-2xl border border-line bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <BookOpen className="h-5 w-5" />
              </span>
              <button
                onClick={() => toggleMutation.mutate(lesson.id)}
                disabled={toggleMutation.isPending}
                className="-m-2 p-2 text-red-500 transition-transform hover:scale-110"
                aria-label="Bỏ lưu"
              >
                <Bookmark className="h-5 w-5 fill-red-500" />
              </button>
            </div>
            <div className="font-bold text-ink">{lesson.title}</div>
            <Link
              href={`/student/lessons/direct/${lesson.id}/discussion`}
              className="flex items-center gap-1.5 self-start text-sm font-bold text-accent-ink hover:underline"
            >
              <Eye className="h-4 w-4" /> Xem bài học
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function StudentBookmarksPage() {
  const [tab, setTab] = useSessionState<TabKey>('mv:filters:bookmarks:tab', 'questions');

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink md:text-3xl">Đã lưu</h1>
      </div>

      <div className="flex w-max max-w-full gap-1 overflow-x-auto rounded-xl bg-bg2 p-1.5 shadow-inner">
        <button
          onClick={() => setTab('questions')}
          className={cn(
            'whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-bold transition-colors',
            tab === 'questions' ? 'bg-card text-accent-ink shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          Câu hỏi đã lưu
        </button>
        <button
          onClick={() => setTab('lessons')}
          className={cn(
            'whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-bold transition-colors',
            tab === 'lessons' ? 'bg-card text-accent-ink shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          Bài học đã lưu
        </button>
      </div>

      {tab === 'questions' ? <QuestionBookmarksTab /> : <LessonBookmarksTab />}
    </div>
  );
}
