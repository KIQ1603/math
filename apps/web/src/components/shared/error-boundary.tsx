'use client';

import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Rendered instead of `children` once a descendant throws during render.
   * Receives the error so callers can show something specific (e.g. include
   * a question id) if useful. */
  fallback: (error: Error) => ReactNode;
}

interface State {
  error: Error | null;
}

/** Class components are the only way to catch render errors in React — no
 * hook equivalent exists. Contains a crash to just this subtree instead of
 * taking down the whole page (e.g. one malformed question shouldn't blank
 * out an entire exam a student is mid-way through). */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (this.state.error) return this.props.fallback(this.state.error);
    return this.props.children;
  }
}
