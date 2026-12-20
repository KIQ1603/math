'use client';

import { Menu, Moon, Search, Sun, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import { NotificationBell } from '@/components/shared/notification-bell';
import { StudentSearch } from '@/components/shared/student-search';
import { UserMenu } from '@/components/shared/user-menu';
import type { NavItem } from '@/lib/nav-config';
import { cn } from '@/lib/utils';

/** Header-nav shell used by the student shell. */
export function HeaderShell({
  navItems,
  menuExtraItems,
  title,
  children,
}: {
  navItems: NavItem[];
  menuExtraItems?: NavItem[];
  title: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  
  // Logic ẩn hiện Header khi cuộn
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollYRef = useRef(0);

  // Xử lý Dark Mode
  const { theme, setTheme, systemTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const currentTheme = theme === 'system' ? systemTheme : theme;
  const isDark = mounted && currentTheme === 'dark';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleScroll = () => {
      const currentY = window.scrollY;
      const isNearTop = currentY < 16;
      const scrollingUp = currentY < lastScrollYRef.current;
      setIsVisible(isNearTop || scrollingUp);
      lastScrollYRef.current = currentY;
    };
    lastScrollYRef.current = window.scrollY;
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!isVisible) setMobileOpen(false);
  }, [isVisible]);

  const toggleTheme = () => setTheme(isDark ? 'light' : 'dark');

  const navClass = (active: boolean) =>
    cn(
      'relative rounded-full px-3 py-1.5 text-[14px] tracking-[-0.01em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
      active
        ? 'bg-blue-50 font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
        : 'font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white',
    );

  const toolButtonClass = cn(
    'flex h-9 w-9 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
    isDark
      ? 'border-slate-700/80 bg-slate-800/70 text-slate-300 hover:border-slate-600 hover:bg-slate-800 hover:text-white'
      : 'border-slate-200/90 bg-slate-50/80 text-slate-600 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900',
  );

  const searchButtonClass = cn(
    'hidden h-9 w-52 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 lg:flex xl:w-60',
    isDark
      ? 'border-slate-700/80 bg-slate-800/70 text-slate-400 hover:border-slate-600 hover:bg-slate-800 hover:text-slate-200'
      : 'border-slate-200/90 bg-slate-50/80 text-slate-500 hover:border-slate-300 hover:bg-slate-100/90 hover:text-slate-700',
  );

  return (
    <div className="theme-app bg-grid-app relative flex min-h-screen flex-col bg-bg text-ink">
      {/* Subtle studio top daylight wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[360px]"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 70% 100% at 50% -20%, rgba(59, 130, 246, 0.14) 0%, transparent 72%)'
            : 'radial-gradient(ellipse 75% 100% at 50% -20%, rgba(59, 130, 246, 0.085) 0%, transparent 72%)',
        }}
      />
      {/* Container giữ vị trí nổi cho Nav */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center p-3 sm:p-4">
        {/* WRAPPER: Khung chứa hiệu ứng viền LED */}
        <div
          className={cn(
            'pointer-events-auto relative flex w-full max-w-7xl overflow-hidden rounded-full p-[1.5px] transition-all duration-500',
            'bg-slate-200/70 shadow-[0_8px_28px_-12px_rgba(15,23,42,0.14)] dark:bg-slate-800/70 dark:shadow-[0_12px_36px_-12px_rgba(0,0,0,0.6)]',
            isVisible ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-24 opacity-0',
          )}
        >
          {/* LED ANIMATION LAYER - Khắc phục giật: Ép GPU render và tách Flex Center */}
          <div className="absolute inset-0 z-0 flex items-center justify-center overflow-hidden rounded-full">
            <div
              className={cn(
                'aspect-square w-[3000px] shrink-0 rounded-full motion-reduce:animate-none',
                isDark ? 'opacity-35' : 'opacity-80',
              )}
              style={{
                // Dùng animation CSS thuần để không bị Tailwind ghi đè
                animation: 'spin 7s linear infinite',
                backgroundImage:
                  'conic-gradient(from 0deg, transparent 0%, transparent 25%, #10b981 35%, #06b6d4 45%, #2563eb 50%, transparent 50%, transparent 75%, #f97316 85%, #ec4899 95%, #a855f7 100%)',
              }}
            />
          </div>

          {/* INNER NAV: Nội dung thực tế chặn giữa, chừa lại viền mảnh */}
          <nav className="relative z-10 flex w-full items-center justify-between gap-4 rounded-full bg-white/95 px-4 py-2.5 backdrop-blur-xl dark:bg-[#0f172a]/95 md:gap-6 md:px-5">
            {/* Logo & Navigation */}
            <div className="flex min-w-0 items-center gap-2.5 md:gap-6">
              <button
                type="button"
                className={cn(
                  'shrink-0 rounded-full p-1.5 transition-colors lg:hidden',
                  isDark ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100',
                )}
                onClick={() => setMobileOpen((v) => !v)}
                aria-label="Mở menu"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>

              <Link
                href="/student/dashboard"
                aria-label={title}
                className="flex shrink-0 items-center gap-2.5 rounded-lg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- small static brand mark, not worth next/image's overhead here */}
                <img
                  src="/logo.png"
                  alt=""
                  className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-slate-900/10 dark:ring-white/10"
                />
                <span className="hidden text-[17px] font-extrabold tracking-[-0.03em] text-slate-950 dark:text-white sm:block">
                  {title.replace('Up', '')}
                  <span className="text-blue-600 dark:text-blue-400">Up</span>
                </span>
              </Link>

              <nav className="hidden items-center gap-1 lg:flex">
                {navItems.map((item) => {
                  const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
                  return (
                    <Link key={item.href} href={item.href} className={navClass(active)}>
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Tools & Settings */}
            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              <button type="button" onClick={() => setSearchOpen(true)} className={searchButtonClass} aria-label="Tìm kiếm">
                <Search className="h-3.5 w-3.5 shrink-0 opacity-75" />
                <span className="truncate text-[13px] font-medium">Tìm bài học, đề thi...</span>
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className={cn(toolButtonClass, 'lg:hidden')}
                aria-label="Tìm kiếm"
              >
                <Search className="h-4 w-4" />
              </button>

              {mounted && (
                <button
                  type="button"
                  onClick={toggleTheme}
                  className={toolButtonClass}
                  aria-label={isDark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
                >
                  {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
              )}

              <div className="flex items-center justify-center">
                <NotificationBell />
              </div>

              <span className="hidden h-5 w-px bg-slate-200 dark:bg-slate-700/80 sm:block" aria-hidden="true" />

              <UserMenu extraItems={menuExtraItems} />
              <StudentSearch
                open={searchOpen}
                onOpenChange={setSearchOpen}
                pages={[...navItems, ...(menuExtraItems ?? [])]}
              />
            </div>
          </nav>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileOpen && (
        <nav
          className={cn(
            'fixed inset-x-3 top-[4.75rem] z-40 flex flex-col gap-1 rounded-2xl border p-2.5 shadow-xl backdrop-blur-xl transition-all sm:inset-x-4 lg:hidden',
            isDark
              ? 'border-slate-800 bg-[#0f172a]/95 shadow-black/50'
              : 'border-slate-200/90 bg-white/95 shadow-slate-900/10',
          )}
        >
          {navItems.map((item) => {
            const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors',
                  active
                    ? 'bg-blue-50 font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                    : isDark
                      ? 'font-medium text-slate-200 hover:bg-slate-800'
                      : 'font-medium text-slate-700 hover:bg-slate-100',
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}

      {/* Main Content */}
      <main className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-4 pb-10 pt-24 sm:px-6 sm:pt-28 md:pb-12 lg:px-8">
        {children}
      </main>
    </div>
  );
}