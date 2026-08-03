import katex from 'katex';

interface Segment {
  type: 'text' | 'inline' | 'display';
  value: string;
}

/** Splits "...$$block$$... $inline$ ..." into text/math segments. Falls back
 * to plain text if a segment isn't valid LaTeX (throwOnError: false) so a
 * typo in one question never blanks out the whole page. */
function splitMath(raw: string): Segment[] {
  const segments: Segment[] = [];
  const blockRe = /\$\$([\s\S]+?)\$\$/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = blockRe.exec(raw))) {
    if (match.index > lastIndex) {
      segments.push(...splitInline(raw.slice(lastIndex, match.index)));
    }
    segments.push({ type: 'display', value: match[1] });
    lastIndex = blockRe.lastIndex;
  }
  if (lastIndex < raw.length) {
    segments.push(...splitInline(raw.slice(lastIndex)));
  }
  return segments;
}

function splitInline(raw: string): Segment[] {
  const segments: Segment[] = [];
  const inlineRe = /\$([^$\n]+?)\$/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = inlineRe.exec(raw))) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: raw.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'inline', value: match[1] });
    lastIndex = inlineRe.lastIndex;
  }
  if (lastIndex < raw.length) {
    segments.push({ type: 'text', value: raw.slice(lastIndex) });
  }
  return segments;
}

function renderKatex(value: string, displayMode: boolean): string {
  try {
    return katex.renderToString(value, { throwOnError: false, displayMode, output: 'html' });
  } catch {
    return displayMode ? `$$${value}$$` : `$${value}$`;
  }
}

/** Renders question/lesson content that may contain LaTeX ($inline$ and
 * $$display$$) via KaTeX, leaving plain text untouched. Use everywhere raw
 * question/lesson text is shown to a student or teacher. */
export function MathContent({ text, className }: { text: string; className?: string }) {
  const segments = splitMath(text);
  return (
    <span className={className}>
      {segments.map((seg, i) => {
        if (seg.type === 'text') {
          return (
            <span key={i} className="whitespace-pre-wrap">
              {seg.value}
            </span>
          );
        }
        const html = renderKatex(seg.value, seg.type === 'display');
        return seg.type === 'display' ? (
          <span
            key={i}
            className="my-2 block overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <span key={i} dangerouslySetInnerHTML={{ __html: html }} />
        );
      })}
    </span>
  );
}
