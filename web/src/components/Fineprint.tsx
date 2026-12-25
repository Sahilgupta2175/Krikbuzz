import type { ReactNode } from 'react';
import { Link } from 'react-router';

/** The line at the foot of every long page. The league is fictional, and the product says so. */
export const Fineprint = ({ children }: { children?: ReactNode }) => (
  <footer className="small soft num px-1 py-4">
    {children} Simulated league: teams and players are fictional. <Link to="/me" className="underline underline-offset-4">Settings</Link>
  </footer>
);
