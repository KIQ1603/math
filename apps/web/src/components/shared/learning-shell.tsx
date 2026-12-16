'use client';

import { BookOpen, ChevronLeft, ChevronRight, Menu, Moon, Sun, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { NotificationBell } from './notification-bell';
import { UserMenu } from './user-menu';
import type { AdminNavGroup, NavItem } from '@/lib/nav-config';
import { cn } from '@/lib/utils';

export function LearningShell({ role, groups, extraItems, children }: {
  role: 'student' | 'teacher' | 'admin';
  groups: AdminNavGroup[];
  extraItems?: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const key = `${role}-sidebar-collapsed`;
  useEffect(() => {
    setMounted(true);
    setCollapsed(localStorage.getItem(key) === 'true');
  }, [key]);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const items = [...groups.flatMap(group => group.items), ...(extraItems ?? [])];
  const active = items.filter(item => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const label = { student: 'Không gian học tập', teacher: 'Không gian giảng dạy', admin: 'Quản trị học tập' }[role];
  // Keep question editors, exam editors, taking and review screens untouched.
  const protectedContent = /\/(questions|exams|practice|assignments)(\/|$)/.test(pathname);
  const navigation = (compact: boolean) => (
    <>
      <Link href={`/${role}/dashboard`} className="academy-brand" aria-label="SpeedUp — Tổng quan">
        <span className="academy-mark"><BookOpen size={22} /></span>
        {!compact && <span>Speed<span className="text-teal-600">Up</span><small>HỌC TOÁN MỖI NGÀY</small></span>}
      </Link>
      <nav aria-label="Điều hướng chính" className="academy-nav">
        {groups.map((group, index) => <div key={group.section ?? index}>
          {!compact && <p className="academy-nav-label">{group.section ?? label}</p>}
          {group.items.map(item => <Link key={item.href} href={item.href} title={compact ? item.label : undefined}
            aria-label={item.label} aria-current={active?.href === item.href ? 'page' : undefined}
            className={cn('academy-nav-link', active?.href === item.href && 'is-active', compact && 'justify-center')} onClick={() => setOpen(false)}>
            <item.icon size={19} className="shrink-0" />{!compact && <span>{item.label}</span>}
          </Link>)}
        </div>)}
        {extraItems && <div>
          {!compact && <p className="academy-nav-label">Hành trình của bạn</p>}
          {extraItems.map(item => <Link key={item.href} href={item.href} title={compact ? item.label : undefined} aria-label={item.label}
            aria-current={active?.href === item.href ? 'page' : undefined} className={cn('academy-nav-link', active?.href === item.href && 'is-active', compact && 'justify-center')}>
            <item.icon size={19} className="shrink-0" />{!compact && item.label}
          </Link>)}
        </div>}
      </nav>
      {!compact && <div className="academy-note"><span aria-hidden="true">x² + y² = r²</span><p>Mỗi bài toán là một bước tiến.</p></div>}
    </>
  );
  return <div className="academy-shell" data-collapsed={collapsed}>
    <aside className="academy-sidebar hidden lg:flex">
      {navigation(collapsed)}
      <button className="academy-collapse" aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'} onClick={() => {
        setCollapsed(!collapsed); localStorage.setItem(key, String(!collapsed));
      }}>{collapsed ? <ChevronRight size={18} /> : <><ChevronLeft size={18} /> Thu gọn menu</>}</button>
    </aside>
    {open && <div className="fixed inset-0 z-50 lg:hidden">
      <button className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" aria-label="Đóng menu" onClick={() => setOpen(false)} />
      <aside className="academy-mobile-sidebar">
        <button className="absolute right-3 top-3 rounded-lg p-2" aria-label="Đóng menu" onClick={() => setOpen(false)}><X size={18} /></button>
        {navigation(false)}
      </aside>
    </div>}
    <div className="academy-workspace">
      <header className="academy-topbar">
        <button className="academy-icon-button lg:hidden" aria-label="Mở menu" aria-expanded={open} onClick={() => setOpen(true)}><Menu size={20} /></button>
        <div className="min-w-0 flex-1"><p className="academy-breadcrumb">SpeedUp <span>/</span> {label}</p><p className="truncate text-sm font-semibold">{active?.label ?? 'Học Toán'}</p></div>
        <button className="academy-icon-button" aria-label={mounted && resolvedTheme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'} onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
          {mounted && resolvedTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <NotificationBell /><UserMenu extraItems={extraItems} />
      </header>
      <main className={cn('academy-main', protectedContent ? `academy-preserved academy-preserved-${role}` : 'academy-content')}>
        {children}
      </main>
    </div>
  </div>;
}
