import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Banner, RetryButton } from '../components/Banner';
import { EmptyState } from '../components/EmptyState';
import { Page } from '../components/Page';
import { Skeleton } from '../components/Skeleton';
import { ApiError, apiGet, apiPost } from '../lib/api';
import { formatClock } from '../lib/format';
import { useMatches } from '../lib/queries';
import { loginUrl } from '../lib/redirect';
import { useTitle } from '../lib/use-title';
import { plural } from '../lib/words';
import { useAuth } from '../stores/auth';
import type { MatchSummary, ServerStatus, SimResult } from '../types/api';

type Command = { match: MatchSummary; action: 'start' | 'stop' | 'step'; balls?: number };
type LogLine = { id: number; at: number; text: string; failed: boolean };

const nameOf = (m: MatchSummary) => `${m.team_a} v ${m.team_b}`;
const DID = {
  start: () => 'Simulation started',
  stop: () => 'Simulation paused',
  step: (r: SimResult) => (r.balls_added > 0 ? `Bowled ${plural(r.balls_added, 'ball')}` : 'Nothing left to bowl'),
};

const upFor = (s: number) => (s < 3600 ? plural(Math.floor(s / 60), 'minute') : plural(Math.floor(s / 3600), 'hour'));

function Controls({ match, running, busy, run }: { match: MatchSummary; running: boolean; busy: boolean; run: (c: Command) => void }) {
  if (match.status === 'completed') return <span className="text-quiet">Finished</span>;
  const button = 'btn btn-line px-3 text-sm';
  return (
    <div role="group" aria-label={`Controls for ${nameOf(match)}`} className="flex flex-wrap gap-2">
      {match.is_demo ? (
        <span className="tap text-sm text-quiet">Always live</span>
      ) : (
        <button type="button" className={button} disabled={busy} onClick={() => run({ match, action: running ? 'stop' : 'start' })}>
          {running ? 'Pause' : 'Start'}
        </button>
      )}
      <button type="button" className={button} disabled={busy} onClick={() => run({ match, action: 'step', balls: 1 })}>
        Bowl a ball
      </button>
      <button type="button" className={button} disabled={busy} onClick={() => run({ match, action: 'step', balls: 6 })}>
        Bowl six
      </button>
    </div>
  );
}

function Desk() {
  const queryClient = useQueryClient();
  const matches = useMatches();
  const status = useQuery({ queryKey: ['status'], queryFn: ({ signal }) => apiGet<ServerStatus>('/api/status', signal), refetchInterval: 5000 });
  const [log, setLog] = useState<LogLine[]>([]);
  const note = (text: string, failed = false) => setLog((l) => [{ id: (l[0]?.id ?? 0) + 1, at: Date.now(), text, failed }, ...l].slice(0, 50));

  const command = useMutation({
    mutationFn: ({ match, action, balls }: Command) => apiPost<SimResult>(`/api/matches/${encodeURIComponent(match.id)}/simulate`, { action, ...(balls && { balls }) }),
    onSuccess: (r, c) => note(`${DID[c.action](r)}, ${nameOf(c.match)}`),
    onError: (err, c) => note(`${err instanceof ApiError ? err.message : 'No answer from the server'} (${nameOf(c.match)})`, true),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['matches'] });
      void queryClient.invalidateQueries({ queryKey: ['status'] });
    },
  });
  const s = status.data;

  return (
    <>
      <p role="status" className="mt-2 text-quiet tabular-nums">
        {s ? (
          <>
            <strong className={s.db ? 'text-ink' : 'text-red'}>{s.db ? 'All systems working' : 'Database not answering'}</strong>. Up for {upFor(s.uptime_s)}, {plural(s.ws_clients, 'fan')} connected, version {s.version}.
          </>
        ) : status.isError ? (
          <strong className="text-red">The server is not answering.</strong>
        ) : (
          'Checking the server…'
        )}
      </p>

      {matches.isError && !matches.data && (
        <div className="mt-6">
          <Banner kind="error" action={<RetryButton onClick={() => void matches.refetch()} />}>
            We couldn&apos;t load the matches.
          </Banner>
        </div>
      )}
      {matches.isPending && <Skeleton className="mt-6 h-40 w-full" />}
      {matches.data && (
        <table className="mt-6 w-full text-left text-[15px] tabular-nums max-tab:block">
          <thead className="border-b-[1.5px] border-ink text-[13px] text-quiet max-tab:sr-only">
            <tr>
              {['Match', 'Score', 'Simulation', 'Controls'].map((h) => (
                <th key={h} scope="col" className="py-2 pr-4 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-tab:block">
            {matches.data.map((m) => {
              const sim = s?.simulator[m.id];
              const running = sim?.running ?? false;
              return (
                <tr key={m.id} className="border-b border-rule align-middle max-tab:grid max-tab:grid-cols-2 max-tab:gap-x-4 max-tab:gap-y-1 max-tab:py-4">
                  <th scope="row" className="py-3 pr-4 font-normal max-tab:col-span-2 max-tab:py-0">
                    <Link to={`/match/${m.id}`} className="link">
                      {nameOf(m)}
                    </Link>
                    <span className="block text-[13px] text-quiet">
                      {m.title}, {m.status}
                    </span>
                  </th>
                  <td className="py-3 pr-4 max-tab:py-0">{m.score ? `${m.score.runs}/${m.score.wickets} (${m.score.overs})` : 'No score yet'}</td>
                  <td className="py-3 pr-4 max-tab:py-0">
                    {m.status === 'completed' ? 'Ended' : running ? 'Running' : 'Paused'}
                    {running && sim?.last_ball_age_ms != null && <span className="text-quiet">, ball {Math.round(sim.last_ball_age_ms / 1000)}s ago</span>}
                  </td>
                  <td className="py-2 max-tab:col-span-2">
                    <Controls match={m} running={running} busy={command.isPending} run={command.mutate} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <section aria-labelledby="log-title" className="mt-10 pb-10">
        <h2 id="log-title" className="headline text-[22px] sm:text-[25px]">
          Action log
        </h2>
        <div role="log" aria-label="Action log" className="mt-2 border-t border-rule">
          {log.length === 0 ? (
            <p className="py-3 text-quiet">What you do on this page is listed here until you leave it.</p>
          ) : (
            <ol className="tabular-nums">
              {log.map((l) => (
                <li key={l.id} className="flex animate-fade gap-4 border-b border-rule py-2.5">
                  <time className="shrink-0 text-quiet">{formatClock(l.at)}</time>
                  <span className={l.failed ? 'font-bold text-red' : ''}>
                    {l.failed && 'Failed: '}
                    {l.text}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </>
  );
}

// The scorer's desk. The server checks the role on every command; hiding the page is only a courtesy.
export function AdminPage() {
  useTitle('Match control');
  const user = useAuth((s) => s.user);
  return (
    <Page>
      <main id="main" tabIndex={-1} className="pt-8 outline-none">
        <h1 className="headline text-[clamp(30px,8vw,45px)]">Match control</h1>
        {user?.role === 'admin' ? (
          <Desk />
        ) : (
          <EmptyState
            title="This page is for the scorer."
            hint={user ? 'Your account can follow, predict and chat, but not run matches.' : 'Log in with an admin account to run the matches.'}
            action={
              <Link to={user ? '/' : loginUrl('/admin')} className="btn">
                {user ? 'Back to matches' : 'Log in'}
              </Link>
            }
          />
        )}
      </main>
    </Page>
  );
}
