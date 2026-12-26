import type { ReactNode } from 'react';

/** `page`: it is all there is on the page, so its title is the heading */
export const EmptyState = ({ title, hint, action, page = false }: { title: string; hint?: string; action?: ReactNode; page?: boolean }) => (
  <div className="py-6">
    {page ? <h1 className="h2">{title}</h1> : <p className="h2">{title}</p>}
    {hint && <p className="soft mt-1 max-w-prose">{hint}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);
