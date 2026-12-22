import type { ReactNode } from 'react';

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="py-6">
      <p className="headline text-2xl italic">{title}</p>
      {hint && <p className="mt-1.5 max-w-prose text-quiet">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
