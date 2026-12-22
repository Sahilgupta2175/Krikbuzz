import type { ReactNode } from 'react';
import { formatClock } from '../lib/format';
import { Banner } from './Banner';

type Props = {
  /** offline: no network. unreachable: the network is up but the server did not answer. back: asking again now. */
  state: 'offline' | 'unreachable' | 'back';
  /** When the scorecard on screen was saved (ms), if known */
  savedAt: number | null;
  action?: ReactNode;
};

// One wording for every "this is not live" moment (docs/03 S9). It always says how old the numbers are.
export function OfflineBanner({ state, savedAt, action }: Props) {
  const at = savedAt === null ? '' : ` saved at ${formatClock(savedAt)}`;
  if (state === 'back') return <Banner kind="info" action={action}>Back online — catching up…</Banner>;
  if (state === 'unreachable') {
    return <Banner kind="warning" action={action}>We can&apos;t reach the server — showing scorecard{at || ' from earlier'}.</Banner>;
  }
  return <Banner kind="warning" action={action}>You&apos;re offline — showing scorecard{at || ' from earlier'}.</Banner>;
}
