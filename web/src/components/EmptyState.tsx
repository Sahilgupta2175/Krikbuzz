import type { ReactNode } from 'react';

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="rounded-md border border-border-subtle bg-surface-1 px-4 py-8 text-center">
      <p className="font-medium text-primary">{title}</p>
      {hint && <p className="mt-1 text-sm text-secondary">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
