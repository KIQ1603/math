'use client';

import { Menu, Moon, Search, Sun, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import { NotificationBell } from '@/components/shared/notification-bell';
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
      'px-1 text-[15px] font-medium transition-colors relative',
      active
        ? 'font-bold text-indigo-600 dark:text-indigo-400'
        : 'text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400'
    );

  const toolButtonClass = cn(
    'flex h-9 w-9 items-center justify-center rounded-full border transition-colors',
    isDark
      ? 'border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-700'
      : 'border-slate-200 bg-white/70 text-slate-600 hover:bg-slate-100'
  );

  const searchButtonClass = cn(
    'hidden lg:flex items-center gap-2 rounded-full border px-4 h-9 text-sm transition-colors w-52 xl:w-64',
    isDark
      ? 'border-slate-700 bg-slate-800/70 text-slate-400 hover:bg-slate-700'
      : 'border-slate-200 bg-white/70 text-slate-500 hover:bg-slate-100'
  );

  return (
    <div className="theme-app bg-grid-app min-h-screen flex flex-col bg-bg">
      
      {/* Container giữ vị trí nổi cho Nav */}
      <div className="fixed inset-x-0 top-0 z-50 flex justify-center p-3 sm:p-4 pointer-events-none">
        
        {/* WRAPPER: Khung chứa hiệu ứng viền LED */}
        <div
          className={cn(
            'relative flex w-full max-w-7xl overflow-hidden rounded-full p-[2px] transition-all duration-500 pointer-events-auto',
            'bg-slate-200/60 shadow-lg shadow-slate-200/50 dark:bg-[#111827]/[0.6] dark:shadow-black/50',
            isVisible ? 'translate-y-0 opacity-100' : '-translate-y-24 opacity-0 pointer-events-none'
          )}
        >
          {/* LED ANIMATION LAYER - Khắc phục giật: Ép GPU render và tách Flex Center */}
          <div className="absolute inset-0 z-0 flex items-center justify-center overflow-hidden rounded-full">
            <div
              className={cn('aspect-square w-[3000px] shrink-0 rounded-full', isDark && 'opacity-40')}
              style={{
                // Dùng animation CSS thuần để không bị Tailwind ghi đè
                animation: 'spin 6s linear infinite',
                // Dải màu đuổi: Đổi từ Xanh ngọc -> Lam và Cam -> Hồng -> Tím
                // Cùng một dải màu cho cả 2 theme, nhưng ở dark mode giảm độ mờ
                // (opacity-40 ở trên) — nền đen làm màu neon full-saturation
                // nổi/loá hơn hẳn so với nền sáng dù cùng mã màu.
                backgroundImage: 'conic-gradient(from 0deg, transparent 0%, transparent 25%, #10b981 35%, #06b6d4 45%, #3b82f6 50%, transparent 50%, transparent 75%, #f97316 85%, #ec4899 95%, #a855f7 100%)'
              }}
            />
          </div>

          {/* INNER NAV: Nội dung thực tế chặn giữa, chừa lại viền 2px */}
          <nav className="relative z-10 flex w-full items-center justify-between gap-4 rounded-full bg-white/95 px-5 py-3 backdrop-blur-xl dark:bg-[#111827]/[0.95] md:gap-8 md:px-6">
            
            {/* Logo & Navigation */}
            <div className="flex min-w-0 items-center gap-3 md:gap-8">
              <button
                className={cn(
                  'shrink-0 rounded-full p-1.5 transition-colors md:hidden',
                  isDark ? 'text-slate-300 hover:bg-slate-700' : 'text-slate-600 hover:bg-slate-100'
                )}
                onClick={() => setMobileOpen((v) => !v)}
                aria-label="Mở menu"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>

              <Link
                href="/student/dashboard"
                aria-label={title}
                className="flex shrink-0 items-center gap-2 transition-transform hover:scale-105"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- small static brand mark, not worth next/image's overhead here */}
                <img src="/logo.png" alt="" className="h-8 w-8 shrink-0 rounded-lg object-cover shadow-md" />
                <span className="hidden text-lg font-black tracking-tighter text-slate-900 dark:text-white sm:block">
                  {title.replace('Up', '')}
                  <span className="text-indigo-600 dark:text-indigo-400">Up</span>
                </span>
              </Link>

              <nav className="hidden items-center gap-5 lg:flex xl:gap-7">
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
            <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
              <button type="button" className={searchButtonClass} aria-label="Tìm kiếm">
                <Search className="h-4 w-4" />
                <span className="truncate font-medium">Tìm bài học, đề thi...</span>
              </button>

              <button type="button" className={cn(toolButtonClass, 'lg:hidden')} aria-label="Tìm kiếm">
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

              <span className="hidden h-6 w-px bg-slate-300 dark:bg-slate-600 sm:block" aria-hidden="true" />

              <UserMenu extraItems={menuExtraItems} />
            </div>
          </nav>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileOpen && (
        <nav
          className={cn(
            'fixed inset-x-3 top-[4.5rem] z-40 flex flex-col gap-1 rounded-3xl border px-3 py-3 shadow-xl backdrop-blur-md transition-all sm:inset-x-4 lg:hidden',
            isDark ? 'border-slate-800/50 bg-slate-900/90' : 'border-white/20 bg-white/90'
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
                  'flex items-center gap-3 rounded-xl px-4 py-3 text-sm transition-colors',
                  active
                    ? 'bg-indigo-100 font-bold text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300'
                    : isDark
                    ? 'font-bold text-slate-100 hover:bg-slate-700'
                    : 'font-bold text-slate-900 hover:bg-slate-100'
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-6 pt-24 sm:px-6 sm:pt-28 md:pb-10 lg:px-8">
        {children}
      </main>
    </div>
  );
}