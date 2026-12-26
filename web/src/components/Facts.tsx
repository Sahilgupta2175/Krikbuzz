import type { ReactNode } from 'react';

/** Titles, each with its text, on one card */
export const Facts = ({ facts }: { facts: [title: string, text: ReactNode][] }) => (
  <dl className="card lines mt-4 py-1">
    {facts.map(([title, text]) => (
      <div key={title} className="py-3">
        <dt className="h3">{title}</dt>
        <dd className="soft">{text}</dd>
      </div>
    ))}
  </dl>
);
