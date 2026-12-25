import type { ReactNode } from 'react';
import { Icon } from './Icon';

type Props = { kind: 'error' | 'warning' | 'info'; children: ReactNode; action?: ReactNode };
const TONE = { error: 'text-err', warning: 'text-warn', info: 'text-info' };

// Errors are announced at once (role=alert); information and warnings wait politely (role=status)
export function Banner({ kind, children, action }: Props) {
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className="card flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
      <p className="flex gap-2.5">
        <span className={TONE[kind]}>
          <Icon name="alert" />
        </span>
        <span>{children}</span>
      </p>
      {action}
    </div>
  );
}

export const RetryButton = ({ onClick, label = 'Try again' }: { onClick: () => void; label?: string }) => (
  <button type="button" onClick={onClick} className="btn">
    {label}
  </button>
);
