// Server component wrapper — `dynamic` route config only takes effect from a
// Server Component, and this page's real content (ai-assistant-client.tsx)
// has to stay a Client Component. Forcing dynamic rendering here sidesteps a
// katex.renderToString() bug that only reproduces during `next build`'s
// static-export prerendering pass (never in `next dev` or at runtime), and
// is the semantically correct choice anyway — this authenticated chat page
// was never a candidate for static caching.
export const dynamic = 'force-dynamic';

import { AiAssistantPageClient } from './ai-assistant-client';

export default function AiAssistantPage() {
  return <AiAssistantPageClient />;
}
