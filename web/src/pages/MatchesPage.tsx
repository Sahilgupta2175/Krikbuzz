import { useMemo } from 'react';
import { Banner, RetryButton } from '../components/Banner';
import { EmptyState } from '../components/EmptyState';
import { OfflineBanner } from '../components/OfflineBanner';
import { Page } from '../components/Page';
import { Skeleton } from '../components/Skeleton';
import { LeadMatch } from '../features/matches/LeadMatch';
import { MatchRow } from '../features/matches/MatchRow';
import { loadMatchesSnapshot } from '../lib/offline-snapshot';
import { useMatches, useServerStatus } from '../lib/queries';
import { useOnline } from '../lib/use-online';
import { useTitle } from '../lib/use-title';
import type { MatchSummary } from '../types/api';

type State = MatchSummary['status'] | 'paused';
const SECTIONS: { status: State; title: string }[] = [
  { status: 'live', title: 'Live now' },
  { status: 'paused', title: 'Paused' },
  { status: 'scheduled', title: 'Upcoming' },
  { status: 'completed', title: 'Finished' },
];

const HEADING = 'headline border-b-[1.5px] border-ink pt-10 pb-2 text-[22px] sm:text-[25px]';

export function MatchesPage() {
  useTitle('Live cricket scores');
  const { data, isPending, isError, refetch, isFetching, dataUpdatedAt } = useMatches();
  const online = useOnline();
  const canPause = (m: MatchSummary) => m.status === 'live' && !m.is_demo;
  const running = useServerStatus(15_000, data?.some(canPause) ?? false).data?.simulator;
  const stateOf = (m: MatchSummary): State => (canPause(m) && running && !running[m.id]?.running ? 'paused' : m.status);
  // No answer from the server: show the list saved on this device, or keep what is already on screen, and say how old it is
  const saved = useMemo(() => (isError && !data ? loadMatchesSnapshot() : null), [isError, data]);
  const matches = data ?? saved?.matches;
  const savedAt = data ? dataUpdatedAt : (saved?.saved_at ?? null);
  const offlineState = !online ? 'offline' : isFetching ? 'back' : 'unreachable';
  // The server lists live matches first, the demo on top
  const lead = matches?.[0];

  return (
    <Page>
      <main id="main" tabIndex={-1} className="pb-12 outline-none">
        <h1 className="sr-only">Matches</h1>

        {isPending && (
          <div role="group" aria-busy="true" aria-label="Loading matches" className="pt-8">
            <Skeleton className="h-72 w-full" />
            <Skeleton className="mt-10 h-20 w-full" />
          </div>
        )}

        {isError && matches && (
          <div className="pt-4">
            <OfflineBanner state={offlineState} savedAt={savedAt} action={offlineState === 'back' ? undefined : <RetryButton onClick={() => void refetch()} />} />
          </div>
        )}

        {isError && !matches && (
          <div className="pt-8">
            <Banner kind="error" action={<RetryButton onClick={() => void refetch()} />}>
              {online ? "We couldn't load the matches." : "You're offline. Open the app once while online and the last matches will be saved here."}
            </Banner>
          </div>
        )}

        {matches && matches.length === 0 && <EmptyState title="No matches yet." hint="Check back soon." />}

        {lead &&
          SECTIONS.map(({ status, title }) => {
            const inSection = matches.filter((m) => stateOf(m) === status);
            if (inSection.length === 0) return null;
            const rest = inSection.filter((m) => m !== lead);
            const leads = inSection.includes(lead);
            return (
              <section key={status} aria-labelledby={`h-${status}`}>
                <h2 id={`h-${status}`} className={leads ? 'sr-only' : HEADING}>
                  {title}
                </h2>
                {leads && <LeadMatch match={lead} paused={status === 'paused'} />}
                {leads && rest.length > 0 && <h3 className={HEADING}>{status === 'live' ? 'Also live' : `Also ${title.toLowerCase()}`}</h3>}
                {rest.map((m) => (
                  <MatchRow key={m.id} match={m} />
                ))}
              </section>
            );
          })}
      </main>
    </Page>
  );
}
