'use client';

import type {
  ClassSummary,
  CreateScheduleEventPayload,
  ScheduleEvent,
} from '@mathverse/shared-types';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { Loader } from '@/components/ui/loader';

const EVENT_TYPES = [
  { value: 'class_session', label: 'Buổi học' },
  { value: 'exam', label: 'Kiểm tra' },
  { value: 'deadline', label: 'Hạn nộp bài' },
  { value: 'other', label: 'Khác' },
];

const EVENT_TYPE_LABEL: Record<string, string> = Object.fromEntries(
  EVENT_TYPES.map((t) => [t.value, t.label]),
);

// One color per class (cycled by index) — the calendar merges every class's
// events onto a single grid, so color is what tells two "ca" (periods) on
// the same day apart when they belong to different classes.
const CLASS_COLORS = [
  { dot: 'bg-indigo-500', chip: 'bg-indigo-50 text-indigo-700', border: 'border-l-indigo-500' },
  { dot: 'bg-purple-500', chip: 'bg-purple-50 text-purple-700', border: 'border-l-purple-500' },
  { dot: 'bg-amber-500', chip: 'bg-amber-50 text-amber-700', border: 'border-l-amber-500' },
  { dot: 'bg-teal-500', chip: 'bg-teal-50 text-teal-700', border: 'border-l-teal-500' },
  { dot: 'bg-rose-500', chip: 'bg-rose-50 text-rose-700', border: 'border-l-rose-500' },
  { dot: 'bg-blue-500', chip: 'bg-blue-50 text-blue-700', border: 'border-l-blue-500' },
];

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function toDatetimeLocal(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

/** "07:00 – 07:45", or just "07:00" for old events saved without an end time. */
function formatTimeRange(startAt: string, endAt: string | null) {
  return endAt ? `${formatTime(startAt)}–${formatTime(endAt)}` : formatTime(startAt);
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('vi-VN', { dateStyle: 'medium' });
}

function dateKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

// A "ca" is a bounded class period — default a new one to 45 minutes (a
// standard lesson period in VN schools) so the calendar always has a real
// end time to show, not just a start time floating with no range.
function addMinutes(datetimeLocal: string, minutes: number) {
  if (!datetimeLocal) return '';
  const d = new Date(datetimeLocal);
  d.setMinutes(d.getMinutes() + minutes);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface FormState {
  classId: string;
  title: string;
  description: string;
  eventType: string;
  startAt: string;
  endAt: string;
}

const EMPTY_FORM: FormState = {
  classId: '',
  title: '',
  description: '',
  eventType: 'class_session',
  startAt: '',
  endAt: '',
};

export default function TeacherSchedulePage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleEvent | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [hiddenClassIds, setHiddenClassIds] = useState<Set<number>>(new Set());

  const classes = useQuery({
    queryKey: queryKeys.classes.mine(),
    queryFn: () => apiClient.get<ClassSummary[]>('/classes/mine'),
  });
  const classList = classes.data ?? [];
  const colorByClassId = new Map(
    classList.map((c, i) => [c.id, CLASS_COLORS[i % CLASS_COLORS.length]]),
  );
  const classById = new Map(classList.map((c) => [c.id, c]));

  // Every class's schedule, merged onto one calendar — a teacher juggles
  // several classes and wants one view, not one dropdown per class.
  const eventQueries = useQueries({
    queries: classList.map((c) => ({
      queryKey: queryKeys.schedule.forClass(c.id),
      queryFn: () => apiClient.get<ScheduleEvent[]>(`/schedule-events?classId=${c.id}`),
    })),
  });
  const eventsLoading = eventQueries.some((q) => q.isLoading);
  const allEvents = useMemo(
    () =>
      eventQueries
        .flatMap((q) => q.data ?? [])
        .filter((ev) => !hiddenClassIds.has(ev.classId))
        .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()),
    [eventQueries, hiddenClassIds],
  );

  function invalidateClass(classId: number) {
    queryClient.invalidateQueries({ queryKey: queryKeys.schedule.forClass(classId) });
  }

  const createMutation = useMutation({
    mutationFn: ({ classId, payload }: { classId: number; payload: CreateScheduleEventPayload }) =>
      apiClient.post(`/schedule-events?classId=${classId}`, payload),
    onSuccess: (_data, variables) => {
      invalidateClass(variables.classId);
      setDialogOpen(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      classId,
      payload,
    }: {
      id: number;
      classId: number;
      payload: CreateScheduleEventPayload;
    }) => apiClient.patch(`/schedule-events/${id}`, payload),
    onSuccess: (_data, variables) => {
      invalidateClass(variables.classId);
      setDialogOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id }: { id: number; classId: number }) =>
      apiClient.delete(`/schedule-events/${id}`),
    onSuccess: (_data, variables) => invalidateClass(variables.classId),
  });

  function openCreate(prefillDate?: Date) {
    setEditing(null);
    const d = prefillDate ? new Date(prefillDate) : new Date();
    d.setHours(7, 0, 0, 0);
    const startAt = toDatetimeLocal(d.toISOString());
    setForm({
      ...EMPTY_FORM,
      classId: String(classList[0]?.id ?? ''),
      startAt,
      endAt: addMinutes(startAt, 45),
    });
    setDialogOpen(true);
  }

  function openEdit(event: ScheduleEvent) {
    setEditing(event);
    setForm({
      classId: String(event.classId),
      title: event.title,
      description: event.description ?? '',
      eventType: event.eventType,
      startAt: toDatetimeLocal(event.startAt),
      endAt: toDatetimeLocal(event.endAt),
    });
    setDialogOpen(true);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const payload: CreateScheduleEventPayload = {
      title: form.title,
      description: form.description || undefined,
      eventType: form.eventType,
      startAt: new Date(form.startAt).toISOString(),
      endAt: form.endAt ? new Date(form.endAt).toISOString() : undefined,
    };
    if (editing) {
      updateMutation.mutate({ id: editing.id, classId: editing.classId, payload });
    } else {
      createMutation.mutate({ classId: Number(form.classId), payload });
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  const eventsByDay = useMemo(() => {
    const map = new Map<string, ScheduleEvent[]>();
    for (const ev of allEvents) {
      const key = dateKey(new Date(ev.startAt));
      const arr = map.get(key) ?? [];
      arr.push(ev);
      map.set(key, arr);
    }
    return map;
  }, [allEvents]);

  const monthLabel = viewDate.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' });

  const calendarDays = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    // Monday-first grid: JS getDay() is 0=Sun..6=Sat, shift so Monday=0.
    const leadingBlank = (firstOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - leadingBlank);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [viewDate]);

  const today = new Date();
  const selectedDayEvents = selectedDay ? (eventsByDay.get(dateKey(selectedDay)) ?? []) : [];

  function toggleClassVisibility(classId: number) {
    setHiddenClassIds((prev) => {
      const next = new Set(prev);
      if (next.has(classId)) next.delete(classId);
      else next.add(classId);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight text-slate-800 md:text-3xl">Lịch học</h1>
        <button
          onClick={() => openCreate(selectedDay ?? undefined)}
          disabled={classList.length === 0}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          <Plus className="h-4 w-4" /> Thêm sự kiện
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[200px_2.6fr_0.7fr]">
        {/* Classes managed — left panel */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-1 flex items-center gap-2 whitespace-nowrap text-xs font-black uppercase text-slate-800">
            <GraduationCap className="h-4 w-4 shrink-0 text-indigo-600" /> Lớp đang quản lý
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Bạn đang quản lý <span className="font-bold text-slate-700">{classList.length}</span>{' '}
            lớp.
          </p>
          <div className="flex flex-col gap-1">
            {classList.map((c) => {
              const color = colorByClassId.get(c.id);
              const hidden = hiddenClassIds.has(c.id);
              return (
                <button
                  key={c.id}
                  onClick={() => toggleClassVisibility(c.id)}
                  className={cn(
                    'flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-bold transition-opacity hover:bg-slate-50',
                    hidden && 'opacity-40',
                  )}
                  title={hidden ? 'Đang ẩn — bấm để hiện lại' : 'Bấm để ẩn khỏi lịch'}
                >
                  <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', color?.dot)} />
                  <span className="truncate text-slate-700">{c.name}</span>
                </button>
              );
            })}
            {classList.length === 0 && (
              <p className="text-xs text-slate-400">Bạn chưa có lớp học nào.</p>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-black capitalize text-slate-800">{monthLabel}</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setViewDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                aria-label="Tháng trước"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-50"
              >
                <ChevronLeft className="h-[18px] w-[18px]" />
              </button>
              <button
                onClick={() => setViewDate(new Date())}
                className="rounded-lg px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Hôm nay
              </button>
              <button
                onClick={() => setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                aria-label="Tháng sau"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-50"
              >
                <ChevronRight className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {WEEKDAY_LABELS.map((w) => (
              <div key={w} className="py-1.5">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((day) => {
              const inMonth = day.getMonth() === viewDate.getMonth();
              const isToday = dateKey(day) === dateKey(today);
              const isSelected = selectedDay && dateKey(day) === dateKey(selectedDay);
              const dayEvents = eventsByDay.get(dateKey(day)) ?? [];
              return (
                <button
                  key={day.toISOString()}
                  onClick={() => setSelectedDay(day)}
                  className={cn(
                    'flex min-h-[96px] flex-col items-start gap-1 rounded-xl border p-1.5 text-left transition-colors',
                    isSelected
                      ? 'border-indigo-400 bg-indigo-50'
                      : 'border-slate-200 hover:bg-slate-50',
                    !inMonth && 'opacity-40',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold',
                      isToday ? 'bg-indigo-600 text-white' : 'text-slate-600',
                    )}
                  >
                    {day.getDate()}
                  </span>
                  <div className="flex w-full flex-col gap-0.5">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <span
                        key={ev.id}
                        className={cn(
                          'flex flex-col rounded px-1 py-0.5 leading-tight',
                          colorByClassId.get(ev.classId)?.chip ?? 'bg-slate-100 text-slate-600',
                        )}
                      >
                        <span className="truncate text-[9px] font-bold">
                          {classById.get(ev.classId)?.name}
                        </span>
                        <span className="text-[8px] font-semibold opacity-80">
                          {formatTimeRange(ev.startAt, ev.endAt)}
                        </span>
                      </span>
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="px-1 text-[9px] font-bold text-slate-400">
                        +{dayEvents.length - 3} ca khác
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-black uppercase tracking-wider text-slate-800">
            {selectedDay
              ? selectedDay.toLocaleDateString('vi-VN', {
                  weekday: 'long',
                  day: '2-digit',
                  month: '2-digit',
                })
              : 'Chọn một ngày'}
          </h3>
          {eventsLoading && <Loader />}
          {!eventsLoading && selectedDay && selectedDayEvents.length === 0 && (
            <p className="text-sm text-slate-400">Không có ca nào trong ngày này.</p>
          )}
          {!selectedDay && (
            <p className="text-sm text-slate-400">
              Bấm vào một ngày trong lịch để xem hoặc thêm ca học.
            </p>
          )}
          <div className="flex flex-col gap-3">
            {selectedDayEvents.map((event) => {
              const color = colorByClassId.get(event.classId);
              const klass = classById.get(event.classId);
              return (
                <div
                  key={event.id}
                  className={cn(
                    'rounded-2xl border border-l-4 border-slate-200 p-4',
                    color?.border,
                  )}
                >
                  <div className="mb-1 flex items-center gap-2">
                    <span className={cn('h-2 w-2 shrink-0 rounded-full', color?.dot)} />
                    <span className="font-bold text-slate-800">{event.title}</span>
                  </div>
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                      {EVENT_TYPE_LABEL[event.eventType] ?? event.eventType}
                    </span>
                    {klass && (
                      <span
                        className={cn('rounded px-2 py-0.5 text-[10px] font-bold', color?.chip)}
                      >
                        {klass.name}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 text-xs font-bold text-slate-700">
                    {formatTimeRange(event.startAt, event.endAt)}
                    <span className="ml-1.5 font-medium text-slate-400">
                      {formatDate(event.startAt)}
                    </span>
                  </div>
                  {event.description && (
                    <p className="mt-2 text-xs text-slate-500">{event.description}</p>
                  )}
                  <div className="mt-3 flex gap-1">
                    <button
                      onClick={() => openEdit(event)}
                      aria-label="Sửa"
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() =>
                        deleteMutation.mutate({ id: event.id, classId: event.classId })
                      }
                      disabled={deleteMutation.isPending}
                      aria-label="Xóa"
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Sửa ca học' : 'Thêm ca học mới'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            {editing ? (
              <p className="text-sm text-muted">
                Lớp: <span className="font-bold">{classById.get(editing.classId)?.name}</span>
              </p>
            ) : (
              <label className="flex flex-col gap-1 text-sm">
                Lớp
                <Select
                  value={form.classId}
                  onChange={(e) => setForm({ ...form, classId: e.target.value })}
                  required
                >
                  <option value="" disabled>
                    Chọn lớp
                  </option>
                  {classList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            <Input
              placeholder="Tiêu đề ca học"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <Select
              value={form.eventType}
              onChange={(e) => setForm({ ...form, eventType: e.target.value })}
            >
              {EVENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
            <label className="flex flex-col gap-1 text-sm">
              Bắt đầu
              <Input
                type="datetime-local"
                value={form.startAt}
                onChange={(e) => {
                  const startAt = e.target.value;
                  setForm((prev) => {
                    // Shift the end time along with the start time,
                    // preserving whatever duration was already set (default
                    // 45 min) — otherwise the end time is left stale and can
                    // end up before the new start time.
                    const prevStart = new Date(prev.startAt).getTime();
                    const prevEnd = new Date(prev.endAt).getTime();
                    const durationMs =
                      prev.startAt && prev.endAt && prevEnd > prevStart
                        ? prevEnd - prevStart
                        : 45 * 60 * 1000;
                    const endAt = startAt
                      ? toDatetimeLocal(
                          new Date(new Date(startAt).getTime() + durationMs).toISOString(),
                        )
                      : prev.endAt;
                    return { ...prev, startAt, endAt };
                  });
                }}
                required
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Kết thúc
              <Input
                type="datetime-local"
                value={form.endAt}
                onChange={(e) => setForm({ ...form, endAt: e.target.value })}
                required
              />
            </label>
            <Textarea
              placeholder="Mô tả (không bắt buộc)"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <Button
              type="submit"
              className="self-end"
              disabled={isSaving || (!editing && !form.classId)}
            >
              {isSaving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Thêm ca học'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
