import { useQuery } from '@tanstack/react-query';
import { RetryButton } from '../components/Banner';
import { Icon } from '../components/Icon';
import { Page } from '../components/Page';
import { apiGet, measurePing } from '../lib/api';
import { useOnline } from '../lib/use-online';
import { useTitle } from '../lib/use-title';
import { plural } from '../lib/words';
import type { ServerStatus } from '../types/api';

const EVERY_MS = 15_000;
const STALE_MS = 15_000; // as /api/ready: a ball comes every 2 to 3 seconds

const ago = (s: number) => (s < 120 ? plural(s, 'second') : s < 7200 ? plural(Math.floor(s / 60), 'minute') : s < 172_800 ? plural(Math.floor(s / 3600), 'hour') : plural(Math.floor(s / 86_400), 'day'));

type Part = { name: string; ok: boolean; word?: string; detail: React.ReactNode };

function partsOf({ ping, status }: { ping: number; status: ServerStatus }): Part[] {
  const age = status.simulator.demo?.last_ball_age_ms ?? null;
  return [
    { name: 'Server', ok: true, detail: `Answered in ${ping} ms. Running for ${ago(status.uptime_s)}.` },
    { name: 'Database', ok: status.db, detail: status.db ? 'Accounts, balls, predictions and chat can be read.' : 'It does not answer, so nothing can be loaded or saved.' },
    {
      name: 'Live match',
      ok: age !== null && age < STALE_MS,
      detail: `${age === null ? 'No ball since the server started.' : `Last ball ${ago(Math.round(age / 1000))} ago.`} ${plural(status.ws_clients, 'fan')} connected.`,
    },
    {
      name: 'Sign in with MyAuth',
      ok: true,
      word: status.myauth ? 'Switched on' : 'Not set up',
      detail: status.myauth ? (
        <>
          MyAuth is a service of its own.{' '}
          <a href="https://myauth-sg.vercel.app/status" className="text">
            See its status
          </a>
        </>
      ) : (
        'Use your email and password.'
      ),
    },
  ];
}

/** What works right now, asked again every 15 seconds. Monitors use GET /api/ready instead. */
export function StatusPage() {
  useTitle('System status');
  const online = useOnline();
  const check = useQuery({
    queryKey: ['health'],
    queryFn: async ({ signal }) => ({ ping: await measurePing(), status: await apiGet<ServerStatus>('/api/status', signal) }),
    refetchInterval: EVERY_MS,
    networkMode: 'always', // no network is an answer too
    retry: false,
  });
  const parts = check.data && !check.isError ? partsOf(check.data) : null; // old numbers would look like good news
  const headline = check.isPending ? 'Checking.' : !parts ? (online ? 'The server does not answer.' : 'You are offline.') : parts.every((p) => p.ok) ? 'Everything is working.' : 'Something is not working.';
  return (
    <Page>
      <h1 className="h1 mt-6">System status</h1>
      <p role="status" className="soft mt-1">
        {headline}
      </p>
      {parts && (
        <dl className="card lines mt-4 py-1">
          {parts.map(({ name, ok, word, detail }) => (
            <div key={name} className="py-3">
              <dt className="h3">{name}</dt>
              <dd className={`small flex items-center gap-1.5 font-semibold ${word ? '' : ok ? 'text-ok' : 'text-err'}`}>
                {!word && <Icon name={ok ? 'tick' : 'alert'} size={18} />}
                {word ?? (ok ? 'Working' : 'Not working')}
              </dd>
              <dd className="soft">{detail}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <RetryButton onClick={() => void check.refetch()} label="Check again" />
        <p className="small soft">Checked every 15 seconds.{parts && ` Version ${check.data?.status.version}.`}</p>
      </div>
    </Page>
  );
}
