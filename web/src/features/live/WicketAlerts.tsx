import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Icon } from '../../components/Icon';
import { apiGet, apiPost } from '../../lib/api';
import { formatClock } from '../../lib/format';
import { loginUrl } from '../../lib/redirect';
import { useAuth } from '../../stores/auth';
import type { MatchSummary } from '../../types/api';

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

const HINT_MS = 6000;

/** Switches notifications for wickets on and off (B1), from the top bar. They arrive with the page closed too. */
export function WicketAlerts({ match }: { match: Pick<MatchSummary, 'id' | 'status'> }) {
  const user = useAuth((s) => s.user);
  const { pathname, search } = useLocation();
  const [until, setUntil] = useState(() => savedUntil(match.id));
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (until === null) return;
    const timer = setTimeout(() => setUntil(null), Math.max(0, until - Date.now()));
    return () => clearTimeout(timer);
  }, [until]);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(null), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);

  if (match.status !== 'live') return null;
  const words = (
    <>
      <Icon name="bell" />
      <span className="word">Wicket alerts</span>
    </>
  );

  // Without push there is nothing to switch. An iPhone can have it: the button says how.
  if (!supported()) {
    if (!/iPhone|iPad/.test(navigator.userAgent)) return null;
    return (
      <>
        <button type="button" className="tool alerts" aria-label="Wicket alerts" onClick={() => setHint('For wicket alerts on iPhone, add Krikbuzz to your Home Screen first.')}>
          {words}
        </button>
        <div role="status">{hint && <p className="hint">{hint}</p>}</div>
      </>
    );
  }
  if (!user && until === null) {
    return (
      <Link to={loginUrl(pathname + search)} className="tool alerts" aria-label="Wicket alerts, log in first" title="Log in for wicket alerts">
        {words}
      </Link>
    );
  }

  const attempt = async (work: () => Promise<void>, failed: string) => {
    setProblem(null);
    setHint(null);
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
      if (permission !== 'granted') return;
      const end = await subscribe(match.id);
      setUntil(end);
      setHint(`Wicket alerts are on until ${formatClock(end)}, also with this page closed.`);
    }, 'The alerts could not be switched on. Try again in a moment.');
  const switchOff = () =>
    attempt(async () => {
      await unsubscribe();
      setUntil(null);
      setHint('Wicket alerts are off.');
    }, 'The alerts could not be switched off. Try again, or block notifications for this site in your browser.');

  const said = busy ? (until === null ? 'Switching on. The first time this can take half a minute.' : 'Switching off.') : hint;
  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={until !== null}
        aria-label="Wicket alerts"
        title={until === null ? 'Tell me about wickets for one hour, with this page closed too' : `On until ${formatClock(until)}`}
        disabled={busy}
        className="tool alerts"
        onClick={() => void (until === null ? switchOn() : switchOff())}
      >
        {words}
      </button>
      <div role="status">{said && <p className="hint">{said}</p>}</div>
      {problem && (
        <p role="alert" className="hint bad">
          {problem}
          <button type="button" aria-label="Close" onClick={() => setProblem(null)}>
            <Icon name="close" size={18} />
          </button>
        </p>
      )}
    </>
  );
}
