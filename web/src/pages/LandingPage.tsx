import { lazy, Suspense, useMemo } from 'react';
import { Link } from 'react-router';
import { Banner, RetryButton } from '../components/Banner';
import { OfflineBanner } from '../components/OfflineBanner';
import { Page } from '../components/Page';
import { Skeleton } from '../components/Skeleton';
import { Hero } from '../features/landing/Hero';
import { LiveCard } from '../features/landing/LiveCard';
import { useInningsSoFar } from '../features/landing/use-innings';
import { WicketAlerts } from '../features/live/WicketAlerts';
import { MatchList } from '../features/matches/MatchList';
import { loadMatchesSnapshot } from '../lib/offline-snapshot';
import { useMatches, useServerStatus } from '../lib/queries';
import { useOnline } from '../lib/use-online';
import { useTitle } from '../lib/use-title';
import type { MatchSummary } from '../types/api';

// Below the first screen, so it is not part of the first download. If it cannot be loaded, the page above it stays.
const Sections = lazy(() => import('../features/landing/Sections').then((m) => ({ default: m.Sections })).catch(() => ({ default: () => null })));

type State = MatchSummary['status'] | 'paused';
const GROUPS: [State, string][] = [
  ['live', 'Live now'],
  ['paused', 'Paused'],
  ['scheduled', 'Upcoming'],
  ['completed', 'Finished'],
];

// What this is, shown working on the match that is being played now, and every match the old front page listed
export function LandingPage() {
  useTitle('Live cricket scores');
  const { data, isPending, isError, refetch, isFetching, dataUpdatedAt } = useMatches();
  const online = useOnline();
  const canPause = (m: MatchSummary) => m.status === 'live' && !m.is_demo;
  const running = useServerStatus(15_000, data?.some(canPause) ?? false).data?.simulator;
  const stateOf = (m: MatchSummary): State => (canPause(m) && running && !running[m.id]?.running ? 'paused' : m.status);
  // No answer from the server: the list saved on this device, or what is already on screen, with its age
  const saved = useMemo(() => (isError && !data ? loadMatchesSnapshot() : null), [isError, data]);
  const matches = data ?? saved?.matches;
  const savedAt = data ? dataUpdatedAt : (saved?.saved_at ?? null);
  const offlineState = !online ? 'offline' : isFetching ? 'back' : 'unreachable';
  // The server lists live matches first, the demo on top
  const lead = matches?.find((m) => stateOf(m) === 'live') ?? matches?.[0];
  const rest = matches?.filter((m) => m !== lead) ?? [];

  const innings = useInningsSoFar(saved ? undefined : lead);

  return (
    <Page wide actions={lead && !saved && <WicketAlerts key={lead.id} match={lead} />}>
      <Hero
        balls={innings}
        actions={
          lead && (
            <div className="flex flex-wrap gap-3">
              <Link to={`/match/${lead.id}`} className="btn solid">
                {stateOf(lead) === 'live' ? 'Follow live' : 'Open the match'}
              </Link>
              {lead.status === 'live' && (
                <Link to={`/match/${lead.id}?tab=predict`} className="btn">
                  Predict an over
                </Link>
              )}
            </div>
          )
        }
        card={lead ? <LiveCard match={lead} state={stateOf(lead)} /> : isPending ? <Skeleton lines={4} label="Loading matches" className="min-h-49 content-start" /> : matches && <p className="h3">No matches yet. The next one will appear here by itself.</p>}
      />

      {isError && (
        <div className="mx-auto max-w-[640px] px-(--g) pt-4">
          {matches ? (
            <OfflineBanner state={offlineState} savedAt={savedAt} action={offlineState === 'back' ? undefined : <RetryButton onClick={() => void refetch()} />} />
          ) : (
            <Banner kind="error" action={<RetryButton onClick={() => void refetch()} />}>
              {online ? "We couldn't load the matches." : "You're offline. Open the app once while online and the last matches will be saved here."}
            </Banner>
          )}
        </div>
      )}

      {lead && innings.length > 0 && (
        <Suspense fallback={null}>
          <Sections match={lead} balls={innings} />
        </Suspense>
      )}

      {rest.length > 0 && (
        <section className="section" aria-labelledby="more-title">
          <h2 id="more-title" className="sh">
            More matches
          </h2>
          <div className="card p-2">
            {GROUPS.map(([state, title]) => {
              const group = rest.filter((m) => stateOf(m) === state);
              if (group.length === 0) return null;
              return (
                <section key={state} aria-labelledby={`h-${state}`}>
                  <h3 id={`h-${state}`} className="h3 soft px-3.5 pt-3">
                    {title}
                  </h3>
                  <MatchList matches={group} />
                </section>
              );
            })}
          </div>
        </section>
      )}
    </Page>
  );
}
