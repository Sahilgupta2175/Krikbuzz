import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { TopBar } from './TopBar';

const ABOUT = [['/help', 'Help'], ['/status', 'Status'], ['/terms', 'Terms'], ['/privacy', 'Privacy']] as const;

/** Every page that is not a match: the bar, one column, and the way to the pages about the site */
export function Page({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar className="relative z-10 shrink-0 lg:h-[84px]" />
      <main id="main" tabIndex={-1} className={`flex-1 outline-none ${wide ? '' : 'mx-auto w-[calc(100%-2*var(--g))] max-w-[600px] pb-10'}`}>
        {children}
      </main>
      <footer className="small flex flex-wrap justify-center gap-x-5 px-(--g) py-3">
        {ABOUT.map(([to, name]) => (
          <Link key={to} to={to} className="text">
            {name}
          </Link>
        ))}
      </footer>
    </div>
  );
}
