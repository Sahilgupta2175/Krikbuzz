import { Link, useNavigate } from 'react-router';
import { Page } from '../components/Page';
import { Choice } from '../components/Segments';
import { Results } from '../features/predict/Results';
import { WicketAlerts } from '../features/live/WicketAlerts';
import { loadLastMatchId } from '../lib/offline-snapshot';
import { useMatch, useMyPredictions } from '../lib/queries';
import { loginUrl } from '../lib/redirect';
import { useTitle } from '../lib/use-title';
import { plural } from '../lib/words';
import { useAuth } from '../stores/auth';
import { useSettings, type Choices } from '../stores/settings';

function Setting<K extends 'theme' | 'motion' | 'spoken'>({ name, hint, field, options }: { name: string; hint: string; field: K; options: [Choices[K], string][] }) {
  const value = useSettings((s) => s[field]);
  const set = useSettings((s) => s.set);
  return (
    <div className="setting">
      <div>
        <h3 className="h3">{name}</h3>
        <p className="small soft">{hint}</p>
      </div>
      <Choice label={name} options={options.map(([id, label]) => ({ id: id as string, label }))} value={value as string} onChange={(id) => set({ [field]: id } as Partial<Choices>)} />
    </div>
  );
}

function Celebrations() {
  const { celebrations, set } = useSettings();
  return (
    <div className="setting">
      <div>
        <h3 className="h3" id="celebrations">
          Celebrations
        </h3>
        <p className="small soft">The ball jumps on a six and the score turns over on a wicket.</p>
      </div>
      <button type="button" role="switch" aria-checked={celebrations} aria-labelledby="celebrations" className="switch" onClick={() => set({ celebrations: !celebrations })}>
        <i />
      </button>
    </div>
  );
}

function LastMatch({ id }: { id: string }) {
  const { data: match } = useMatch(id);
  const { data: mine } = useMyPredictions(id);
  return (
    <>
      {mine && <p className="soft num">{plural(mine.total_points, 'point')} in your last match</p>}
      <div className="stack mt-5">
        <Results matchId={id} />
        {match && <WicketAlerts match={match} />}
      </div>
    </>
  );
}

export function MePage() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();
  const last = loadLastMatchId();
  useTitle(user ? user.name : 'Settings');
  return (
    <Page>
      <h1 className="h1 mt-6">{user ? user.name : 'Settings'}</h1>
      {user && last && <LastMatch id={last} />}
      <section aria-label="Settings" className="card lines mt-4 py-1">
        <Setting name="Appearance" hint="Light, dark, or the same as your device." field="theme" options={[['device', 'Device'], ['light', 'Light'], ['dark', 'Dark']]} />
        <Setting name="Movement" hint="Less keeps every fact and drops the animation." field="motion" options={[['normal', 'Normal'], ['less', 'Less']]} />
        <Celebrations />
        <Setting name="Spoken updates" hint="What a screen reader is told without asking." field="spoken" options={[['key', 'Key moments'], ['overs', 'Overs'], ['off', 'Off']]} />
      </section>
      <div className="mt-5 flex flex-wrap gap-2">
        {user?.role === 'admin' && (
          <Link to="/admin" className="btn">
            Match control
          </Link>
        )}
        {user ? (
          <button
            type="button"
            className="btn"
            onClick={() => {
              logout();
              void navigate(last ? `/match/${last}` : '/');
            }}
          >
            Log out
          </button>
        ) : (
          <Link to={loginUrl('/me')} className="btn solid">
            Log in
          </Link>
        )}
      </div>
    </Page>
  );
}
