/** Mirrors apps/api/src/modules/12-schedule ClassScheduleEvent model. */
export interface ScheduleEvent {
  id: number;
  classId: number;
  createdBy: number;
  title: string;
  description: string | null;
  eventType: string;
  relatedType: string | null;
  relatedId: number | null;
  startAt: string;
  endAt: string | null;
  createdAt: string;
}

export interface CreateScheduleEventPayload {
  title: string;
  description?: string;
  eventType: string;
  startAt: string;
  endAt?: string;
}

export type UpdateScheduleEventPayload = Partial<CreateScheduleEventPayload>;
