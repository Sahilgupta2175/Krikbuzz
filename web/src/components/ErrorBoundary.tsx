import { Component, type ReactNode } from 'react';
import { EmptyState } from './EmptyState';
import { Wordmark } from './Wordmark';

// The last line of defence: a bug in any page shows this instead of a blank screen. `resetKey` is the address, so
// going to another page recovers without a reload.
type Props = { resetKey: string; children: ReactNode };

export class ErrorBoundary extends Component<Props, { failedAt: string | null }> {
  override state = { failedAt: null as string | null };

  static getDerivedStateFromError() {
    return { failedAt: '' };
  }
  static getDerivedStateFromProps(props: Props, state: { failedAt: string | null }) {
    if (state.failedAt === '') return { failedAt: props.resetKey };
    return state.failedAt !== null && state.failedAt !== props.resetKey ? { failedAt: null } : null;
  }

  override render() {
    if (this.state.failedAt === null) return this.props.children;
    return (
      <main id="main" tabIndex={-1} role="alert" className="wrap py-6 outline-none">
        <Wordmark />
        <EmptyState
          title="This page stopped working."
          hint="The match goes on, and nothing you saved is lost. Load the page again to pick it up."
          action={
            <button type="button" className="btn" onClick={() => window.location.reload()}>
              Load again
            </button>
          }
        />
      </main>
    );
  }
}
