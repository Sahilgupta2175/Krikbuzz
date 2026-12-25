import type { ReactNode } from 'react';
import { Fineprint } from './Fineprint';
import { TopBar } from './TopBar';

/** Every page that is not a match: the bar, one column, the foot */
export function Page({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar className={wide ? 'relative z-10 lg:h-[84px] lg:shrink-0' : ''} />
      <main id="main" tabIndex={-1} className={`flex-1 outline-none ${wide ? '' : 'mx-auto w-[calc(100%-2*var(--g))] max-w-[600px] pb-10'}`}>
        {children}
      </main>
      <div className="px-(--g)">
        <Fineprint />
      </div>
    </div>
  );
}
