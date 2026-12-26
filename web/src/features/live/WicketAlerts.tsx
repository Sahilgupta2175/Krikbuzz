import { useEffect, useReducer } from 'react';
import { useParams } from 'react-router';
import { create } from 'zustand';
import { Icon } from '../../components/Icon';
import { apiGet, apiPost } from '../../lib/api';
import { formatClock } from '../../lib/format';
import { useMatches } from '../../lib/queries';
import { useAuth } from '../../stores/auth';

// Which match this browser gets alerts for, and until when. The server holds one match per browser and forgets it by itself.
const KEY = 'krikbuzz:v1:alerts';
type Alerts = { match_id: string; until: string };

function running(): { matchId: string; end: number } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Alerts | null;
    const end = Date.parse(saved?.until ?? '');
    return saved && end > Date.now() && Notification.permission === 'granted' ? { matchId: saved.match_id, end } : null;
  } catch {
    return null;
  }
}

/** Outside the menu, because switching on can take longer than the menu stays open. Whether they are on is in storage. */
const useAlerts = create<{ busy: string | null; problem: string | null }>(() => ({ busy: null, problem: null }));

// An iPhone has these only once the site is on the Home Screen
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function subscribe(matchId: string): Promise<void> {
  if (!(await navigator.serviceWorker.getRegistration())) throw new Error('no service worker'); // `ready` would wait for ever
  const { pushManager } = await navigator.serviceWorker.ready;
  const { key } = await apiGet<{ key: string }>('/api/push/key');
  await (await pushManager.getSubscription())?.unsubscribe(); // it may belong to an older key, and browsers refuse to mix them
  const subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const alerts = await apiPost<Alerts>('/api/push/subscribe', { match_id: matchId, subscription });
  localStorage.setItem(KEY, JSON.stringify(alerts));
}

// After this the push service refuses the server's next alert, and the server forgets this browser
async function unsubscribe(): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration();
  await (await registration?.pushManager.getSubscription())?.unsubscribe();
  localStorage.removeItem(KEY);
}

// The switch is only there for someone logged in, so alerts must not outlive the login
useAuth.subscribe((now, before) => {
  if (before.user && !now.user && running()) void unsubscribe().catch(() => undefined);
});

async function attempt(busy: string, work: () => Promise<string | void>, failed: string) {
  useAlerts.setState({ busy, problem: null });
  const problem = await work().catch(() => failed);
  useAlerts.setState({ busy: null, problem: problem ?? null });
}
const switchOn = (matchId: string) =>
  attempt(
    'Switching on. The first time this can take half a minute.',
    async () => {
      // Before anything else: browsers only ask right after a press
      const permission = await Notification.requestPermission();
      if (permission === 'denied') return 'Notifications are blocked. Allow them for this site in your browser, then try again.';
      if (permission === 'granted') await subscribe(matchId);
    },
    'The alerts could not be switched on. Try again in a moment.',
  );
const switchOff = () => attempt('Switching off.', unsubscribe, 'The alerts could not be switched off. Try again, or block notifications for this site in your browser.');

function Switch() {
  const { id } = useParams(); // the match on this page, if there is one
  const { data, isPending } = useMatches();
  const { busy, problem } = useAlerts();
  const [, lookAgain] = useReducer((n: number) => n + 1, 0);
  const now = running();
  const live = data?.filter((m) => m.status === 'live') ?? [];
  const matchId = (live.find((m) => m.id === id) ?? live.find((m) => m.id === now?.matchId) ?? live[0])?.id ?? now?.matchId;
  const end = now !== null && now.matchId === matchId ? now.end : null;

  useEffect(() => {
    if (end === null) return;
    const timer = setTimeout(lookAgain, Math.max(0, end - Date.now()) + 20);
    return () => clearTimeout(timer);
  }, [end]);

  const press = () => {
    if (busy || matchId === undefined) return;
    void (end === null ? switchOn(matchId) : switchOff());
  };
  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={end !== null}
        aria-label="Wicket alerts"
        aria-describedby="alerts-state"
        aria-disabled={busy !== null || matchId === undefined || undefined}
        title="A notification for each wicket, for one hour, also with this page closed"
        onClick={press}
      >
        <Icon name="bell" />
        <span className="min-w-0 flex-1">
          Wicket alerts
          <small id="alerts-state">{busy ?? (end !== null ? `On until ${formatClock(end)}` : matchId !== undefined ? 'Off' : isPending ? 'Checking' : 'No match is live now')}</small>
        </span>
        <span aria-hidden="true" className="switch">
          <i />
        </span>
      </button>
      <p role="status" className="sr-only">
        {busy}
      </p>
      {problem && (
        <p role="alert" className="small px-3 pb-2 text-err">
          {problem}
        </p>
      )}
    </>
  );
}

/** Switches notifications for wickets on and off (B1), in the account menu. They arrive with the page closed too. */
export function WicketAlerts() {
  if (supported()) return <Switch />;
  if (!/iPhone|iPad/.test(navigator.userAgent)) return null;
  return (
    <p className="small soft px-3 py-2">For wicket alerts on iPhone, add Krikbuzz to your Home Screen first.</p>
  );
}
