import type { ReactNode } from 'react';

type Props = { kind: 'error' | 'warning' | 'info'; children: ReactNode; action?: ReactNode };

const STYLE = {
  error: 'border-error text-error',
  warning: 'border-warning text-warning',
  info: 'border-four text-four',
} as const;

// Errors are announced at once (role=alert); information and warnings wait politely (role=status)
export function Banner({ kind, children, action }: Props) {
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-sm border bg-surface-1 p-3 ${STYLE[kind]}`}
    >
      <p>{children}</p>
      {action}
    </div>
  );
}

export function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 rounded-sm bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover"
    >
      Try again
    </button>
  );
}
