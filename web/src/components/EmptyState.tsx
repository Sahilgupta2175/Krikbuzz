import type { ReactNode } from 'react';

export const EmptyState = ({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) => (
  <div className="py-6">
    <p className="h2">{title}</p>
    {hint && <p className="soft mt-1 max-w-prose">{hint}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);
