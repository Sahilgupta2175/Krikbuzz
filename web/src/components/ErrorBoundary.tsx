import { Component, type ReactNode } from 'react';
import { EmptyState } from './EmptyState';
import { Wordmark } from './Wordmark';

// A bug never leaves a blank screen. Around a page it shows a message, around a `section` it shows one there and the
// rest keeps working, around an `extra` nobody would miss it shows nothing. `resetKey` is the address or the section,
// so going to another one recovers without a reload.
type Props = { resetKey: string; around?: 'page' | 'section' | 'extra'; children: ReactNode };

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
    // A full reload, because the data that broke it can still be in memory
    const again = (
      <button type="button" className="btn solid" onClick={() => window.location.reload()}>
        Load again
      </button>
    );
    if (this.props.around === 'extra') return null;
    if (this.props.around === 'section') {
      return (
        <div role="alert">
          <EmptyState title="This section stopped working." hint="The score and the other sections still work. Load the page again to bring this one back." action={again} />
        </div>
      );
    }
    return (
      <main id="main" tabIndex={-1} className="mx-auto w-[calc(100%-2*var(--g))] max-w-[600px] py-6 outline-none">
        <Wordmark />
        <div role="alert">
          <EmptyState title="This page stopped working." hint="The match goes on, and nothing you saved is lost. Load the page again to pick it up." action={again} />
        </div>
      </main>
    );
  }
}
