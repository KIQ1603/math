'use client';

import { ChevronsLeft, ChevronsRight, Menu, Moon, Sun, X } from 'lucide-react';
import { useTheme } from 'next-themes';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { NotificationBell } from '@/components/shared/notification-bell';
import { UserMenu } from '@/components/shared/user-menu';
import { useAuth } from '@/lib/auth-context';
import type { NavItem } from '@/lib/nav-config';
import { cn } from '@/lib/utils';

const COLLAPSE_KEY = 'teacher-sidebar-collapsed';

/** Sidebar shell for the teacher portal — same nav items as the rest of the
 * app, but restyled to match templateUI/Manage/Teacher's indigo/slate visual
 * identity exactly (raw Tailwind classes, not the shared --accent tokens, so
 * this doesn't bleed into student/admin styling). The templates use a top
 * header; per instruction this is a sidebar instead, everything else kept
 * the same. Collapsible to an icon-only rail, remembered across reloads.
 * Dark mode follows the same site-wide next-themes toggle as every other shell. */
export function TeacherShell({
  navItems,
  children,
}: {
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const { theme, setTheme } = useTheme();
  const dark = theme === 'dark';

  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === 'true');
    setHydrated(true);
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(COLLAPSE_KEY, String(next));
      return next;
    });
  }

  const nav = (isCollapsed: boolean) => (
    <nav className="flex flex-1 flex-col gap-1 p-3">
      {navItems.map((item) => {
        const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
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
                ? 'bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white',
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
    </nav>
  );

  const logo = (isCollapsed: boolean) => (
    <Link
      href="/teacher/dashboard"
      className={cn('flex items-center gap-2 px-2', isCollapsed && 'justify-center px-0')}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- small static brand mark, not worth next/image's overhead here */}
      <img
        src="/logo.png"
        alt=""
        className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-md shadow-indigo-200 dark:shadow-none"
      />
      {!isCollapsed && (
        <span className="text-lg font-black tracking-tighter text-slate-900 dark:text-white">
          Speed<span className="text-indigo-600 dark:text-indigo-400">Up</span>{' '}
          <span className="ml-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            Teacher
          </span>
        </span>
      )}
    </Link>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] transition-colors dark:bg-[#0f172a]">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-20 hidden flex-col border-r border-slate-200 bg-white transition-[width] duration-200 dark:border-slate-700 dark:bg-[#1e293b] md:flex',
          collapsed ? 'md:w-[72px]' : 'md:w-64',
          !hydrated && 'md:w-64',
        )}
      >
        <div className="flex h-16 items-center border-b border-slate-100 dark:border-slate-700 md:h-[72px]">
          {logo(collapsed)}
        </div>
        {nav(collapsed)}
        <div className="border-t border-slate-100 p-3 dark:border-slate-700">
          <button
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
            className={cn(
              'flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white',
              collapsed && 'justify-center px-0',
            )}
          >
            {collapsed ? (
              <ChevronsRight className="h-[18px] w-[18px] shrink-0" />
            ) : (
              <>
                <ChevronsLeft className="h-[18px] w-[18px] shrink-0" /> Thu gọn
              </>
            )}
          </button>
        </div>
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
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 shadow-sm backdrop-blur-md dark:border-slate-700 dark:bg-[#1e293b]/[0.9] sm:px-6 md:h-[72px] lg:px-8">
          <button
            className="p-1.5 text-slate-600 hover:text-slate-900 dark:text-slate-300 md:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Mở menu"
          >
            <Menu className="h-6 w-6" />
          </button>
          <div className="hidden md:block" />
          <div className="flex items-center gap-3">
            <button
              onClick={() => setTheme(dark ? 'light' : 'dark')}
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
                <p className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">Giáo viên Toán</p>
              </div>
            )}
            <UserMenu />
          </div>
        </header>
        <main className="bg-grid-slate min-h-[calc(100vh-4rem)] w-full px-4 py-6 sm:px-6 md:py-8 lg:px-8">
          <div className="mx-auto w-full max-w-[1400px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
