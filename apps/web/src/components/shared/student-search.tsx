'use client';

import type {
  Chapter,
  ClassSummary,
  ExamSummary,
  Grade,
  LessonContentBlock,
  LessonSummary,
  PaginatedResult,
  TextbookSet,
  TopicGroup,
} from '@mathverse/shared-types';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, ClipboardList, Layers, CornerDownLeft, GraduationCap, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Loader } from '@/components/ui/loader';
import { apiClient } from '@/lib/api-client';
import type { NavItem } from '@/lib/nav-config';
import { cn } from '@/lib/utils';

interface Result {
  key: string;
  group: 'Trang' | 'Lộ trình' | 'Bài học' | 'Đề thi' | 'Lớp học';
  title: string;
  hint?: string;
  icon: typeof Search;
  go: () => Promise<string> | string;
}

const GROUP_ORDER: Result['group'][] = ['Trang', 'Lộ trình', 'Bài học', 'Đề thi', 'Lớp học'];

/** Remove diacritics so "luyen tap" matches "Luyện tập". */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Search box in the student header: pages, lessons (server search), exams and
 * classes (filtered locally). Opens by click or Ctrl/⌘+K. */
export function StudentSearch({
  open,
  onOpenChange,
  pages,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pages: NavItem[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [navigating, setNavigating] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const q = query.trim();
  const debounced = useDebounced(q, 250);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActive(0);
      setNavigating(false);
    }
  }, [open]);

  const lessons = useQuery({
    queryKey: ['search', 'lessons', debounced],
    queryFn: () =>
      apiClient.get<PaginatedResult<LessonSummary>>(
        `/lessons?search=${encodeURIComponent(debounced)}&limit=6`,
      ),
    enabled: open && debounced.length >= 2,
    staleTime: 60_000,
  });
  // Lộ trình structure (grades → textbook sets → chapters, plus topic groups).
  // Small, cached tables, so they are filtered locally.
  const curriculum = useQuery({
    queryKey: ['search', 'curriculum'],
    queryFn: async () => {
      const [grades, topicGroups] = await Promise.all([
        apiClient.get<Grade[]>('/grades'),
        apiClient.get<TopicGroup[]>('/topic-groups'),
      ]);
      const sets = (
        await Promise.all(grades.map((g) => apiClient.get<TextbookSet[]>(`/textbook-sets?gradeId=${g.id}`)))
      ).flat();
      const chapters = (
        await Promise.all(sets.map((s) => apiClient.get<Chapter[]>(`/chapters?textbookSetId=${s.id}`)))
      ).flat();
      return { grades, topicGroups, sets, chapters };
    },
    enabled: open && q.length >= 1,
    staleTime: 5 * 60_000,
  });
  const classes = useQuery({
    queryKey: ['classes', 'mine'],
    queryFn: () => apiClient.get<ClassSummary[]>('/classes/mine'),
    enabled: open,
    staleTime: 60_000,
  });
  const exams = useQuery({
    queryKey: ['search', 'exams', (classes.data ?? []).map((c) => c.id).join(',')],
    queryFn: async () => {
      const lists = await Promise.all([
        apiClient.get<ExamSummary[]>('/exams?scope=library'),
        ...(classes.data ?? [])
          .filter((c) => c.membershipStatus === 'approved')
          .map((c) => apiClient.get<ExamSummary[]>(`/exams?classId=${c.id}`)),
      ]);
      const seen = new Map<number, ExamSummary>();
      lists.flat().forEach((e) => seen.set(e.id, e));
      return [...seen.values()];
    },
    enabled: open && q.length >= 1 && classes.isSuccess,
    staleTime: 60_000,
  });

  const results = useMemo<Result[]>(() => {
    const needle = fold(q);
    const out: Result[] = [];
    pages
      .filter((p) => needle === '' || fold(p.label).includes(needle))
      .forEach((p) =>
        out.push({ key: `p${p.href}`, group: 'Trang', title: p.label, icon: p.icon, go: () => p.href }),
      );
    if (needle === '') return out;
    const cur = curriculum.data;
    if (cur) {
      const gradeName = new Map(cur.grades.map((g) => [g.id, g.name ?? '']));
      const setById = new Map(cur.sets.map((s) => [s.id, s]));
      const toGrade = (gradeId: number) => `/student/lessons/${gradeId}`;
      cur.grades
        .filter((g) => fold(g.name ?? '').includes(needle))
        .forEach((g) =>
          out.push({ key: `g${g.id}`, group: 'Lộ trình', title: g.name ?? `Khối ${g.id}`, hint: 'Khối lớp', icon: Layers, go: () => toGrade(g.id) }),
        );
      cur.sets
        .filter((s) => fold(`${s.name ?? ''} ${gradeName.get(s.gradeId) ?? ''}`).includes(needle))
        .slice(0, 6)
        .forEach((s) =>
          out.push({ key: `s${s.id}`, group: 'Lộ trình', title: s.name ?? 'Bộ sách', hint: gradeName.get(s.gradeId), icon: Layers, go: () => toGrade(s.gradeId) }),
        );
      cur.chapters
        .filter((c) => fold(c.name ?? '').includes(needle))
        .slice(0, 6)
        .forEach((c) => {
          const set = setById.get(c.textbookSetId);
          if (!set) return;
          out.push({
            key: `ch${c.id}`,
            group: 'Lộ trình',
            title: c.name ?? 'Chương',
            hint: [gradeName.get(set.gradeId), set.name].filter(Boolean).join(' · '),
            icon: Layers,
            go: () => toGrade(set.gradeId),
          });
        });
      const firstGrade = cur.grades[0];
      if (firstGrade) {
        cur.topicGroups
          .filter((g) => fold(g.name ?? '').includes(needle))
          .forEach((g) =>
            out.push({ key: `tg${g.id}`, group: 'Lộ trình', title: g.name ?? 'Chuyên đề', hint: 'Chuyên đề', icon: Layers, go: () => toGrade(firstGrade.id) }),
          );
      }
    }
    (lessons.data?.data ?? []).forEach((l) =>
      out.push({
        key: `l${l.id}`,
        group: 'Bài học',
        title: l.title,
        icon: BookOpen,
        // Open on the lesson's first content block, falling back to examples.
        go: async () => {
          const blocks = await apiClient
            .get<LessonContentBlock[]>(`/lessons/${l.id}/content-blocks`)
            .catch(() => [] as LessonContentBlock[]);
          return `/student/lessons/direct/${l.id}/${blocks[0] ? `block-${blocks[0].id}` : 'examples'}`;
        },
      }),
    );
    (exams.data ?? [])
      .filter((e) => fold(e.title).includes(needle))
      .slice(0, 6)
      .forEach((e) =>
        out.push({
          key: `e${e.id}`,
          group: 'Đề thi',
          title: e.title,
          hint: e.durationMinutes ? `${e.durationMinutes} phút` : undefined,
          icon: ClipboardList,
          go: () => `/student/exams/${e.id}`,
        }),
      );
    (classes.data ?? [])
      .filter((c) => fold(`${c.name} ${c.classCode}`).includes(needle))
      .slice(0, 5)
      .forEach((c) =>
        out.push({
          key: `c${c.id}`,
          group: 'Lớp học',
          title: c.name,
          hint: c.classCode,
          icon: GraduationCap,
          go: () => `/student/classes/${c.id}`,
        }),
      );
    return out.sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
  }, [q, pages, curriculum.data, lessons.data, exams.data, classes.data]);

  useEffect(() => setActive(0), [q]);

  const loading =
    q.length >= 1 &&
    ((q.length >= 2 && (lessons.isFetching || q !== debounced)) || exams.isFetching || curriculum.isFetching);

  const choose = async (r: Result | undefined) => {
    if (!r || navigating) return;
    setNavigating(true);
    try {
      const href = await r.go();
      onOpenChange(false);
      router.push(href);
    } finally {
      setNavigating(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void choose(results[active]);
    }
  };

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  let lastGroup: string | null = null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[18%] max-w-xl -translate-y-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Tìm kiếm</DialogTitle>
        <div className="flex items-center gap-3 border-b border-line px-4 py-3 pr-12">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Tìm bài học, đề thi, lớp học..."
            className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted"
          />
        </div>
        <div ref={listRef} className="max-h-[50vh] overflow-y-auto p-2">
          {results.map((r, i) => {
            const header = r.group !== lastGroup ? r.group : null;
            lastGroup = r.group;
            return (
              <div key={r.key}>
                {header && (
                  <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-muted">{header}</p>
                )}
                <button
                  type="button"
                  data-idx={i}
                  onMouseMove={() => setActive(i)}
                  onClick={() => void choose(r)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm',
                    i === active ? 'bg-accent/10 text-ink' : 'text-ink/80',
                  )}
                >
                  <r.icon className="h-4 w-4 shrink-0 text-accent-ink" />
                  <span className="min-w-0 flex-1 truncate">{r.title}</span>
                  {r.hint && <span className="shrink-0 text-xs text-muted">{r.hint}</span>}
                  {i === active && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-muted" />}
                </button>
              </div>
            );
          })}
          {loading && <Loader size="sm" label="Đang tìm" />}
          {!loading && q.length >= 1 && results.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-muted">Không tìm thấy kết quả cho “{q}”.</p>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-line px-4 py-2 text-[11px] text-muted">
          <span>↑↓ chọn · Enter mở · Esc đóng</span>
          {navigating && <span>Đang mở…</span>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
