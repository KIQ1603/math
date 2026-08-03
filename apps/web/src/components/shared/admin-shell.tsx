'use client';

import { ChevronsLeft, ChevronsRight, Menu, Moon, ShieldCheck, Sun, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { NotificationBell } from '@/components/shared/notification-bell';
import { UserMenu } from '@/components/shared/user-menu';
import { useAuth } from '@/lib/auth-context';
import type { AdminNavGroup } from '@/lib/nav-config';
import { cn } from '@/lib/utils';

const COLLAPSE_KEY = 'admin-sidebar-collapsed';
const THEME_KEY = 'admin-theme';

/** Sidebar shell for the Admin portal — restyled to match templateUI/Manage/Admin's
 * indigo/cyan visual identity (Space Grotesk headings, IBM Plex Sans body) and its own
 * dark/light toggle, kept independent from the site-wide --accent tokens (same approach
 * as TeacherShell for templateUI/Manage/Teacher) so this never bleeds into student/teacher
 * styling. Dark mode here is a `dark` class scoped to this shell's own wrapper — it does
 * NOT touch <html data-theme> (the marketing/student/teacher theming mechanism), so the
 * two toggles never fight each other. */
export function AdminShell({
  navGroups,
  children,
}: {
  navGroups: AdminNavGroup[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [dark, setDark] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === 'true');
    setDark(localStorage.getItem(THEME_KEY) === 'dark');
    setHydrated(true);
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(COLLAPSE_KEY, String(next));
      return next;
    });
  }

  function toggleTheme() {
    setDark((prev) => {
      const next = !prev;
      localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
      return next;
    });
  }

  // Only the single most-specific match should light up — e.g. `/admin/questions/new`
  // is itself a valid prefix-match for the sibling `/admin/questions` link too, which
  // used to highlight both at once. Picking the longest matching href fixes that.
  const flatNavItems = navGroups.flatMap((g) => g.items);
  const activeHref = flatNavItems
    .filter((item) => pathname === item.href || pathname?.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  const nav = (isCollapsed: boolean) => (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
      {navGroups.map((group, gi) => (
        <div key={group.section ?? `top-${gi}`}>
          {group.section && !isCollapsed && (
            <p className="px-3 pb-1 pt-4 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {group.section}
            </p>
          )}
          {group.items.map((item) => {
            const active = item.href === activeHref;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  isCollapsed && 'justify-center px-0',
                  active
                    ? 'bg-indigo-600/10 font-bold text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-400'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800',
                )}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                {!isCollapsed && item.label}
                {isCollapsed && (
                  <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-white opacity-0 shadow-lg transition-opacity delay-150 group-hover:opacity-100">
                    {item.label}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const logo = (isCollapsed: boolean) => (
    <Link
      href="/admin/dashboard"
      className={cn('flex items-center gap-2 px-2', isCollapsed && 'justify-center px-0')}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-200 dark:shadow-none">
        <ShieldCheck className="h-[18px] w-[18px]" />
      </span>
      {!isCollapsed && (
        <span className="text-lg font-black tracking-tight text-slate-900 dark:text-white">
          MATH<span className="text-indigo-600 dark:text-indigo-400">LEARN</span>
        </span>
      )}
    </Link>
  );

  return (
    <div data-theme={dark ? 'dark' : undefined}>
      <div className="min-h-screen bg-[#f8fafc] font-sans text-slate-800 transition-colors dark:bg-[#0f172a] dark:text-slate-200">
        {/* Desktop sidebar */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-20 hidden flex-col border-r border-slate-200 bg-white transition-[width] duration-200 dark:border-slate-700 dark:bg-[#1e293b] md:flex',
            collapsed ? 'md:w-[72px]' : 'md:w-64',
            !hydrated && 'md:w-64',
          )}
        >
          <div
            className={cn(
              'flex items-center border-b border-slate-100 dark:border-slate-700',
              collapsed ? 'flex-col justify-center gap-2 py-3' : 'h-16 justify-between px-4',
            )}
          >
            {logo(collapsed)}
            <button
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
              title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
              className="flex shrink-0 items-center justify-center rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-50 hover:text-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
            >
              {collapsed ? (
                <ChevronsRight className="h-4 w-4" />
              ) : (
                <ChevronsLeft className="h-4 w-4" />
              )}
            </button>
          </div>
          {nav(collapsed)}
        </aside>

        {/* Mobile sidebar */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
            <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-white dark:bg-[#1e293b]">
              <div className="flex h-16 items-center justify-between border-b border-slate-100 px-2 dark:border-slate-700">
                {logo(false)}
                <button onClick={() => setMobileOpen(false)} aria-label="Đóng menu" className="p-2">
                  <X className="h-5 w-5 text-slate-500" />
                </button>
              </div>
              {nav(false)}
            </aside>
          </div>
        )}

        <div
          className={cn('transition-[padding] duration-200', collapsed ? 'md:pl-[72px]' : 'md:pl-64')}
        >
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 shadow-sm backdrop-blur-md dark:border-slate-700 dark:bg-[#1e293b]/90 sm:px-6 lg:px-8">
            <button
              className="p-1.5 text-slate-600 hover:text-slate-900 dark:text-slate-300 md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Mở menu"
            >
              <Menu className="h-6 w-6" />
            </button>
            <div className="hidden md:block" />
            <div className="flex items-center gap-3 sm:gap-5">
              <button
                onClick={toggleTheme}
                title="Sáng / Tối"
                className="flex items-center text-xl text-slate-500 transition-colors hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
              >
                {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </button>
              <div className="h-6 w-px bg-slate-200 dark:bg-slate-700" />
              <NotificationBell />
              <div className="h-6 w-px bg-slate-200 dark:bg-slate-700" />
              {user && (
                <div className="hidden text-right sm:block">
                  <p className="text-xs font-bold leading-none text-slate-900 dark:text-white">
                    {user.fullName ?? user.email}
                  </p>
                  <p className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Quản trị viên
                  </p>
                </div>
              )}
              <UserMenu />
            </div>
          </header>
          <main className="min-h-[calc(100vh-4rem)] w-full bg-[#f8fafc] px-4 py-6 dark:bg-[#0f172a] sm:px-6 md:py-8 lg:px-8">
            <div className="mx-auto w-full max-w-[1400px]">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
