import type { Config } from 'tailwindcss';

// Lesson "theory" content blocks let admins author raw HTML with Tailwind
// utility classes (apps/web/src/components/shared/theory-content.tsx) — but
// that HTML lives in the database, not in any file this config's `content`
// globs scan, so the JIT compiler would otherwise never generate CSS for
// classes typed in there. This safelist is a deliberately bounded set of the
// utility groups admins actually reach for (colors, spacing, typography,
// layout, gradients, rounding, shadows) — not exhaustive, but covers the
// common cases without safelisting the entire Tailwind class universe.
const COLORS = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const SHADES = '50|100|200|300|400|500|600|700|800|900';
const SPACING = '0|0\\.5|1|1\\.5|2|2\\.5|3|3\\.5|4|5|6|7|8|9|10|12|14|16|20|24';

const theoryContentSafelist = [
  { pattern: new RegExp(`^(bg|text|border|from|to|via|ring|decoration)-(${COLORS})-(${SHADES})$`) },
  { pattern: new RegExp(`^(bg|text|border)-(white|black|transparent|current)$`) },
  { pattern: new RegExp(`^(p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y)-(${SPACING})$`) },
  { pattern: /^rounded(-none|-sm|-md|-lg|-xl|-2xl|-3xl|-full)?$/ },
  { pattern: /^shadow(-sm|-md|-lg|-xl|-2xl|-inner|-none)?$/ },
  { pattern: /^text-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|left|center|right|justify)$/ },
  { pattern: /^font-(thin|light|normal|medium|semibold|bold|extrabold|black|sans|serif|mono|italic)$/ },
  { pattern: /^(w|h|min-w|min-h|max-w|max-h)-(0|full|screen|auto|fit|min|max|4|6|8|9|10|12|16|20|24|32|xs|sm|md|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl)$/ },
  { pattern: /^(grid-cols|col-span|grid-rows|row-span)-([1-9]|1[0-2])$/ },
  { pattern: /^(md|lg):(grid-cols|col-span)-([1-9]|1[0-2])$/ },
  { pattern: /^bg-gradient-to-(r|l|t|b|tr|tl|br|bl)$/ },
  { pattern: /^(items|justify|content)-(start|end|center|between|around|evenly|stretch)$/ },
  'flex', 'grid', 'inline-flex', 'inline-grid', 'block', 'inline-block', 'hidden',
  'flex-col', 'flex-row', 'flex-wrap', 'overflow-hidden', 'overflow-x-auto', 'mx-auto', 'my-auto',
  'border', 'border-2', 'border-4', 'leading-8', 'leading-relaxed', 'tracking-wide', 'uppercase',
];

export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  safelist: theoryContentSafelist,
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        bg2: 'var(--bg2)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        line: 'var(--line)',
        card: 'var(--card)',
        accent: 'var(--accent)',
        'accent-ink': 'var(--accent-ink)',
        accent2: 'var(--accent2)',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'sans-serif'],
        mono: ['var(--font-ibm-plex-mono)', 'monospace'],
      },
      keyframes: {
        floatY: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
      animation: {
        floatY: 'floatY 4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
