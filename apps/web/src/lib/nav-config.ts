import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  Bell,
  Bookmark,
  Bot,
  Calendar,
  ClipboardList,
  ClipboardPlus,
  CreditCard,
  FileEdit,
  FileText,
  FolderTree,
  GitBranch,
  GraduationCap,
  History,
  LayoutDashboard,
  Library,
  ListChecks,
  MessageSquare,
  Newspaper,
  PenLine,
  RefreshCw,
  Route,
  Send,
  Settings,
  ShieldAlert,
  Ticket,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

// Top-level student header nav. Lớp học is the home for class-scoped social
// features (Chat lớp/Bài tập/Thông báo/Lịch học, as small tabs once a class
// is picked); Bài học is purely curriculum browsing (shown as "Lộ trình"). Thành tích/Thống kê
// live behind the user-avatar dropdown instead — see STUDENT_MENU_EXTRA.
export const STUDENT_NAV: NavItem[] = [
  { label: 'Tổng quan', href: '/student/dashboard', icon: LayoutDashboard },
  { label: 'Lộ trình', href: '/student/lessons', icon: Route },
  { label: 'Đề thi', href: '/student/exams', icon: ClipboardList },
  { label: 'Lớp học của tôi', href: '/student/classes', icon: GraduationCap },
];

/** Secondary student links surfaced from the user-avatar dropdown, not the main header nav. */
export const STUDENT_MENU_EXTRA: NavItem[] = [
  { label: 'Thành tích', href: '/student/achievements', icon: Trophy },
  { label: 'Thống kê', href: '/student/statistics', icon: BarChart3 },
  { label: 'Lịch sử làm bài', href: '/student/history', icon: History },
  { label: 'Bài học đã lưu', href: '/student/bookmarks', icon: Bookmark },
  { label: 'Gói thành viên', href: '/student/membership', icon: CreditCard },
  { label: 'Trợ lý AI (sắp ra mắt)', href: '/student/ai-assistant', icon: Bot },
];

export const TEACHER_NAV: NavItem[] = [
  { label: 'Tổng quan', href: '/teacher/dashboard', icon: LayoutDashboard },
  { label: 'Lớp học', href: '/teacher/classes', icon: GraduationCap },
  { label: 'Ngân hàng câu hỏi', href: '/teacher/questions', icon: PenLine },
  { label: 'Bài tập', href: '/teacher/assignments', icon: FileText },
  { label: 'Đề thi', href: '/teacher/exams', icon: ClipboardList },
  { label: 'Chat lớp', href: '/teacher/chat', icon: MessageSquare },
  { label: 'Lịch học', href: '/teacher/schedule', icon: Calendar },
  { label: 'Thống kê', href: '/teacher/statistics', icon: BarChart3 },
];

export interface AdminNavGroup {
  section: string | null;
  items: NavItem[];
}

/** Admin sidebar — grouped to match templateUI/Manage/Admin's 6 sections exactly
 * (18 pages total across rule.md's final file list). `/admin/statistics` (score
 * leaderboard) predates that spec and isn't one of the 18 — kept reachable by
 * direct URL but intentionally left out of this nav so it doesn't drift the count. */
export const ADMIN_NAV: AdminNavGroup[] = [
  {
    section: null,
    items: [{ label: 'Tổng quan', href: '/admin/dashboard', icon: LayoutDashboard }],
  },
  {
    section: 'Cấu hình & Chương trình học',
    items: [
      { label: 'Cấu hình hệ thống', href: '/admin/settings', icon: Settings },
      { label: 'Khung chương trình', href: '/admin/catalog', icon: GitBranch },
      { label: 'Bài học theo chương', href: '/admin/lessons', icon: FolderTree },
      { label: 'Danh mục (mức độ/loại đề...)', href: '/admin/lookups', icon: ListChecks },
    ],
  },
  {
    section: 'Ngân hàng câu hỏi & Đề thi',
    items: [
      { label: 'Tạo câu hỏi hệ thống', href: '/admin/questions/new', icon: FileEdit },
      { label: 'Ngân hàng câu hỏi', href: '/admin/questions', icon: Library },
      { label: 'Tạo đề thi hệ thống', href: '/admin/exams/new', icon: ClipboardPlus },
      { label: 'Kho đề thi hệ thống', href: '/admin/exams', icon: ClipboardList },
    ],
  },
  {
    section: 'Kinh doanh',
    items: [
      { label: 'Gói thành viên', href: '/admin/plans', icon: CreditCard },
      { label: 'Mã giảm giá', href: '/admin/coupons', icon: Ticket },
      { label: 'Gói của người dùng', href: '/admin/subscriptions', icon: RefreshCw },
      { label: 'Giao dịch', href: '/admin/payments', icon: Wallet },
    ],
  },
  {
    section: 'Vận hành',
    items: [
      { label: 'Người dùng', href: '/admin/users', icon: Users },
      { label: 'Thông báo', href: '/admin/notifications', icon: Send },
      { label: 'Bài viết Blog', href: '/admin/blog', icon: Newspaper },
      { label: 'Báo cáo vi phạm', href: '/admin/reports', icon: ShieldAlert },
    ],
  },
  {
    section: 'Analytics',
    items: [{ label: 'Lượt truy cập', href: '/admin/analytics', icon: TrendingUp }],
  },
];

export const NOTIFICATIONS_NAV_ICON = Bell;
