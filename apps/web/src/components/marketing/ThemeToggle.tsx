'use client';

import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = mounted && theme === 'dark';

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      title="Sáng / Tối"
      className="grid h-9 w-9 place-items-center rounded-full border border-line text-ink transition-colors hover:border-accent"
    >
      {isDark ? '☀' : '☾'}
    </button>
  );
}
