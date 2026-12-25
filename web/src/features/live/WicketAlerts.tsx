import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { apiGet, apiPost } from '../../lib/api';
import { formatClock } from '../../lib/format';
import { loginUrl } from '../../lib/redirect';
import { useAuth } from '../../stores/auth';
import type { MatchDetail } from '../../types/api';

// Which match this browser gets alerts for, and until when. The server holds one match per browser and forgets it by itself.
const KEY = 'krikbuzz:v1:alerts';
type Alerts = { match_id: string; until: string };

function savedUntil(matchId: string): number | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Alerts | null;
    return saved?.match_id === matchId && Notification.permission === 'granted' ? Date.parse(saved.until) : null;
  } catch {
    return null;
  }
}

// An iPhone has these only once the site is on the Home Screen
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function subscribe(matchId: string): Promise<number> {
  if (!(await navigator.serviceWorker.getRegistration())) throw new Error('no service worker'); // `ready` would wait for ever
  const { pushManager } = await navigator.serviceWorker.ready;
  const { key } = await apiGet<{ key: string }>('/api/push/key');
  await (await pushManager.getSubscription())?.unsubscribe(); // it may belong to an older key, and browsers refuse to mix them
  const subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const alerts = await apiPost<Alerts>('/api/push/subscribe', { match_id: matchId, subscription });
  localStorage.setItem(KEY, JSON.stringify(alerts));
  return Date.parse(alerts.until);
}

// After this the push service refuses the server's next alert, and the server forgets this browser
async function unsubscribe(): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration();
  await (await registration?.pushManager.getSubscription())?.unsubscribe();
  localStorage.removeItem(KEY);
}

/** Switches notifications for wickets on and off (B1). They arrive with the page closed too. */
export function WicketAlerts({ match }: { match: MatchDetail }) {
  const user = useAuth((s) => s.user);
  const { pathname, search } = useLocation();
  const [until, setUntil] = useState(() => savedUntil(match.id));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (until === null) return;
    const timer = setTimeout(() => setUntil(null), Math.max(0, until - Date.now()));
    return () => clearTimeout(timer);
  }, [until]);

  if (match.status !== 'live') return null;
  if (!supported()) return /iPhone|iPad/.test(navigator.userAgent) ? <p className="small soft px-1">For wicket alerts on iPhone, add Krikbuzz to your Home Screen first.</p> : null;

  const attempt = async (work: () => Promise<void>, failed: string) => {
    setProblem(null);
    setBusy(true);
    try {
      await work();
    } catch {
      setProblem(failed);
    } finally {
      setBusy(false);
    }
  };
  const switchOn = () =>
    attempt(async () => {
      // Before anything else: browsers only ask right after a press
      const permission = await Notification.requestPermission();
      if (permission === 'denied') setProblem('Notifications are blocked. Allow them for this site in your browser, then try again.');
      if (permission === 'granted') setUntil(await subscribe(match.id));
    }, 'The alerts could not be switched on. Try again in a moment.');
  const switchOff = () =>
    attempt(async () => {
      await unsubscribe();
      setUntil(null);
    }, 'The alerts could not be switched off. Try again, or block notifications for this site in your browser.');

  return (
    <div className="small flex flex-wrap items-center gap-x-4 px-1">
      {until !== null ? (
        <>
          <p role="status">Wicket alerts are on until {formatClock(until)}.</p>
          <button type="button" disabled={busy} onClick={() => void switchOff()} className="text">
            Turn off
          </button>
        </>
      ) : user ? (
        <>
          <button type="button" disabled={busy} onClick={() => void switchOn()} className="text">
            Alert me to wickets
          </button>
          <p role="status" className="soft">
            {busy ? 'Switching on. The first time this can take half a minute.' : 'For one hour, with this page closed too.'}
          </p>
        </>
      ) : (
        <Link to={loginUrl(pathname + search)} className="text">
          Log in for wicket alerts
        </Link>
      )}
      {problem && (
        <p role="alert" className="w-full pb-3 text-err">
          {problem}
        </p>
      )}
    </div>
  );
}
