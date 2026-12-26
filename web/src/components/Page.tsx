import type { ReactNode } from 'react';
import { TopBar } from './TopBar';

/** Every page that is not a match: the bar and one column */
export function Page({ wide = false, actions, children }: { wide?: boolean; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar actions={actions} className="relative z-10 shrink-0 lg:h-[84px]" />
      <main id="main" tabIndex={-1} className={`flex-1 outline-none ${wide ? '' : 'mx-auto w-[calc(100%-2*var(--g))] max-w-[600px] pb-10'}`}>
        {children}
      </main>
    </div>
  );
}
