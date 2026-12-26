import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Banner, RetryButton } from '../components/Banner';
import { EmptyState } from '../components/EmptyState';
import { Page } from '../components/Page';
import { Skeleton } from '../components/Skeleton';
import { ApiError, apiPost } from '../lib/api';
import { formatClock } from '../lib/format';
import { useMatches, useServerStatus } from '../lib/queries';
import { loginUrl } from '../lib/redirect';
import { useTitle } from '../lib/use-title';
import { plural } from '../lib/words';
import { useAuth } from '../stores/auth';
import type { MatchSummary, SimResult } from '../types/api';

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
  if (match.status === 'completed') return <span className="soft">Finished</span>;
  const button = 'btn';
  return (
    <div role="group" aria-label={`Controls for ${nameOf(match)}`} className="flex flex-wrap gap-2">
      {match.is_demo ? (
        <span className="soft flex min-h-11 items-center">Always live</span>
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
  const status = useServerStatus(5000);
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
      <p role="status" className="num mt-3 flex flex-wrap content-start items-center gap-x-5 gap-y-1 max-md:min-h-13">
        {s ? (
          <>
            <strong className={`status ${s.db ? '[&>i]:bg-ok' : 'text-err [&>i]:bg-err'}`}>
              <i aria-hidden="true" />
              {s.db ? 'All systems working' : 'Database not answering'}
            </strong>
            <span className="sr-only">. </span>
            <span className="soft">Up for {upFor(s.uptime_s)}</span>
            <span className="sr-only">. </span>
            <span className="soft">{plural(s.ws_clients, 'fan')} connected</span>
            <span className="sr-only">.</span>
          </>
        ) : status.isError ? (
          <strong className="text-err">The server is not answering.</strong>
        ) : (
          'Checking the server'
        )}
      </p>

      {matches.isError && !matches.data && (
        <div className="mt-6">
          <Banner kind="error" action={<RetryButton onClick={() => void matches.refetch()} />}>
            We couldn&apos;t load the matches.
          </Banner>
        </div>
      )}
      {matches.isPending && <Skeleton lines={4} label="Loading the matches" />}
      {matches.data && (
        <div className="card mt-6">
          <table className="w-full text-left text-[15px] tabular-nums max-md:block">
            <thead className="border-b border-line text-[13px] soft max-md:sr-only">
              <tr>
                {['Match', 'Score', 'Simulation', 'Controls'].map((h) => (
                  <th key={h} scope="col" className="py-2 pr-4 font-normal">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="max-md:block">
              {matches.data.map((m) => {
                const sim = s?.simulator[m.id];
                const running = sim?.running ?? false;
                return (
                  <tr key={m.id} className="border-b border-line last:border-b-0 align-middle max-md:grid max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-1 max-md:py-4">
                    <th scope="row" className="py-3 pr-4 font-normal max-md:col-span-2 max-md:py-0">
                      <Link to={`/match/${m.id}`} className="text">
                        {nameOf(m)}
                      </Link>
                      <span className="block text-[13px] soft">
                        {m.title}, {m.status}
                      </span>
                    </th>
                    <td className="py-3 pr-4 max-md:py-0">{m.score ? `${m.score.runs}/${m.score.wickets} (${m.score.overs})` : 'No score yet'}</td>
                    <td className="py-3 pr-4 max-md:py-0">
                      {m.status === 'completed' ? 'Ended' : running ? 'Running' : m.status === 'scheduled' ? 'Not started' : 'Paused'}
                      {running && sim?.last_ball_age_ms != null && <span className="soft">, ball {Math.round(sim.last_ball_age_ms / 1000)}s ago</span>}
                    </td>
                    <td className="py-2 max-md:col-span-2">
                      <Controls match={m} running={running} busy={command.isPending} run={command.mutate} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <section aria-labelledby="log-title" className="mt-10 pb-10">
        <h2 id="log-title" className="h3">
          Action log
        </h2>
        <div role="log" aria-label="Action log" className="mt-2 border-t border-line">
          {log.length === 0 ? (
            <p className="py-3 soft">What you do on this page is listed here until you leave it.</p>
          ) : (
            <ol className="tabular-nums">
              {log.map((l) => (
                <li key={l.id} className="flex animate-fade gap-4 border-b border-line py-2.5">
                  <time className="shrink-0 soft">{formatClock(l.at)}</time>
                  <span className={l.failed ? 'font-bold text-err' : ''}>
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
    <Page wide>
      <div className="mx-auto w-[calc(100%-2*var(--g))] max-w-[1180px] pt-6">
        <h1 className="h1">Match control</h1>
        {user?.role === 'admin' ? (
          <Desk />
        ) : (
          <EmptyState
            title="This page is for the scorer."
            hint={user ? 'Your account can follow, predict and chat, but not run matches.' : 'Log in with an admin account to run the matches.'}
            action={
              <Link to={user ? '/' : loginUrl('/admin')} className="btn solid">
                {user ? 'Back to matches' : 'Log in'}
              </Link>
            }
          />
        )}
      </div>
    </Page>
  );
}
