'use client';

import { Calculator, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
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

  return (
    <div className="theme-app bg-grid-app min-h-screen bg-bg">
      <header className="sticky top-0 z-40 border-b border-line bg-bg2 shadow-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 md:gap-8">
            <Link href="/student/dashboard" className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white shadow-sm shadow-accent/20">
                <Calculator className="h-5 w-5" />
              </span>
              <span className="text-lg font-black tracking-tight text-ink">{title}</span>
            </Link>
            <nav className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => {
                const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
                      active
                        ? 'bg-accent/10 font-bold text-accent-ink'
                        : 'text-muted hover:bg-bg hover:text-ink',
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <span className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
            <UserMenu extraItems={menuExtraItems} />
            <button
              className="md:hidden"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Mở menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {mobileOpen && (
          <nav className="flex flex-col gap-1 border-t border-line px-4 py-3 md:hidden">
            {navItems.map((item) => {
              const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium',
                    active ? 'bg-accent/10 font-bold text-accent-ink' : 'text-ink hover:bg-bg',
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">{children}</main>
    </div>
  );
}
