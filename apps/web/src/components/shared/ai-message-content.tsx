import Markdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import { cn } from '@/lib/utils';

// AI replies come back as Markdown (headings, **bold**, lists — models write
// this by default) mixed with LaTeX ($inline$/$$display$$, per the system
// prompt). Question/lesson content elsewhere in the app is plain text + LaTeX
// only (no Markdown), so that keeps using the simpler `MathContent` — this
// component is deliberately scoped to AI Assistant chat bubbles only.
const markdownComponents = {
  h1: (p: React.ComponentPropsWithoutRef<'h1'>) => (
    <h1 className="mb-1 mt-2 text-base font-black first:mt-0" {...p} />
  ),
  h2: (p: React.ComponentPropsWithoutRef<'h2'>) => (
    <h2 className="mb-1 mt-2 text-sm font-black first:mt-0" {...p} />
  ),
  h3: (p: React.ComponentPropsWithoutRef<'h3'>) => (
    <h3 className="mb-1 mt-2 text-sm font-bold first:mt-0" {...p} />
  ),
  p: (p: React.ComponentPropsWithoutRef<'p'>) => (
    <p className="mb-2 whitespace-pre-wrap last:mb-0" {...p} />
  ),
  ul: (p: React.ComponentPropsWithoutRef<'ul'>) => (
    <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0" {...p} />
  ),
  ol: (p: React.ComponentPropsWithoutRef<'ol'>) => (
    <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0" {...p} />
  ),
  code: (p: React.ComponentPropsWithoutRef<'code'>) => (
    <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[0.85em]" {...p} />
  ),
  pre: (p: React.ComponentPropsWithoutRef<'pre'>) => (
    <pre className="mb-2 overflow-x-auto rounded-lg bg-black/10 p-3 text-xs last:mb-0" {...p} />
  ),
  a: (p: React.ComponentPropsWithoutRef<'a'>) => (
    <a className="underline" target="_blank" rel="noreferrer" {...p} />
  ),
  table: (p: React.ComponentPropsWithoutRef<'table'>) => (
    <div className="mb-2 overflow-x-auto last:mb-0">
      <table className="w-full min-w-[320px] border-collapse text-xs" {...p} />
    </div>
  ),
  th: (p: React.ComponentPropsWithoutRef<'th'>) => (
    <th className="border border-current/20 px-2 py-1 text-left font-bold" {...p} />
  ),
  td: (p: React.ComponentPropsWithoutRef<'td'>) => (
    <td className="border border-current/20 px-2 py-1" {...p} />
  ),
};

export function AiMessageContent({ text, className }: { text: string; className?: string }) {
  return (
    <div
      className={cn(
        // KaTeX's own stylesheet sets `.katex { font-size: 1.21em }` — a
        // deliberate bump that assumes it's sitting in a normal-size (~16px)
        // paragraph. Our chat bubbles use text-sm (14px), so that 1.21x
        // compounds into math that visibly towers over the surrounding
        // words; pinning it back to 1em matches the two up.
        'text-sm leading-relaxed [&_.katex-display]:my-2 [&_.katex]:!text-[1em]',
        className,
      )}
    >
      <Markdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={markdownComponents}>
        {text}
      </Markdown>
    </div>
  );
}
