import type { ReactNode } from 'react';

type Props = { kind: 'error' | 'warning' | 'info'; children: ReactNode; action?: ReactNode };

// A scorer's margin note: a rule down the left edge, thicker and red when something went wrong.
// Errors are announced at once (role=alert); information and warnings wait politely (role=status).
export function Banner({ kind, children, action }: Props) {
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`flex animate-fade flex-wrap items-center justify-between gap-x-6 gap-y-2 py-1 pl-4 ${kind === 'error' ? 'border-l-4 border-red font-bold text-red' : 'border-l-4 border-ink'}`}
    >
      <p>{children}</p>
      {action}
    </div>
  );
}

export function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="btn btn-line">
      Try again
    </button>
  );
}
