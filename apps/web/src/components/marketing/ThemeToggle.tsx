'use client';

import { useEffect, useState } from 'react';

export function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const stored = localStorage.getItem('mathverse-theme');
    if (stored === 'dark') setTheme('dark');
  }, []);

  useEffect(() => {
    if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('mathverse-theme', theme);
  }, [theme]);

  return (
    <button
      type="button"
      onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
      title="Sáng / Tối"
      className="grid h-9 w-9 place-items-center rounded-full border border-line text-ink transition-colors hover:border-accent"
    >
      {theme === 'dark' ? '☀' : '☾'}
    </button>
  );
}
