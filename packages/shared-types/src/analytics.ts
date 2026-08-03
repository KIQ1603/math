export interface AnalyticsSummary {
  totalViews: number;
  guestViews: number;
  loggedInViews: number;
  distinctPathCount: number;
}

export interface DailyPageviewPoint {
  date: string;
  count: number;
}

export interface TopPageStat {
  path: string;
  views: number;
}

export interface DeviceStat {
  deviceType: string;
  count: number;
}

export interface ConversionFunnel {
  landingViews: number;
  registeredCount: number;
  purchasedCount: number;
}

export interface DashboardWidgets {
  studentCount: number;
  teacherCount: number;
  classCount: number;
  revenueThisMonth: number;
  newStudentsThisWeek: number;
  newTeachersThisWeek: number;
  newClassesThisWeek: number;
  /** null when there's no completed revenue last month to compare against. */
  revenueGrowthPct: number | null;
}

export interface DashboardAlerts {
  expiringSoon: number;
  stuckPending: number;
}

export interface RecentActivityEvent {
  kind: 'payment' | 'user' | 'report';
  text: string;
  time: string;
}
