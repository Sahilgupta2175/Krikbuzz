import { ApiStatus } from './components/ApiStatus';

export function App() {
  return (
    <div className="min-h-dvh bg-canvas text-primary">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-sm focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent"
      >
        Skip to content
      </a>
      <header className="flex items-center justify-between border-b border-border-subtle bg-surface-1 px-4 py-3 md:px-6">
        <span className="font-display text-2xl font-bold tracking-tight">
          krik<span className="text-accent">buzz</span>
        </span>
        <span className="rounded-full bg-live px-2.5 py-0.5 text-xs font-semibold tracking-wide text-on-accent">LIVE</span>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl space-y-6 px-4 py-8 md:px-6">
        <div className="space-y-2">
          <h1 className="font-display text-4xl font-bold leading-none md:text-6xl">Every ball. Every fact.</h1>
          <p className="text-secondary">The live cricket match centre is being built. Scores, predictions, chat and grounded AI are coming.</p>
        </div>
        <ApiStatus />
      </main>
    </div>
  );
}
