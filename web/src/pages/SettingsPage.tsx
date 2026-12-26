import { Link } from 'react-router';
import { Page } from '../components/Page';
import { DeleteAccount } from '../features/account/DeleteAccount';
import { Choice } from '../components/Segments';
import { useTitle } from '../lib/use-title';
import { useSettings, type Choices } from '../stores/settings';

function Setting<K extends 'motion' | 'spoken'>({ name, hint, field, options }: { name: string; hint: string; field: K; options: [Choices[K], string][] }) {
  const value = useSettings((s) => s[field]);
  const set = useSettings((s) => s.set);
  return (
    <div className="setting">
      <div>
        <h2 className="h3">{name}</h2>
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
        <h2 className="h3" id="celebrations">
          Celebrations
        </h2>
        <p className="small soft">The ball jumps on a six and the score turns over on a wicket.</p>
      </div>
      <button type="button" role="switch" aria-checked={celebrations} aria-labelledby="celebrations" className="switch" onClick={() => set({ celebrations: !celebrations })}>
        <i />
      </button>
    </div>
  );
}

/** Choices of this device, so a visitor has them too. Light and dark are one press in the top bar. */
export function SettingsPage() {
  useTitle('Settings');
  return (
    <Page>
      <h1 className="h1 mt-6">Settings</h1>
      <section aria-label="Settings" className="card lines mt-4 py-1">
        <Setting name="Movement" hint="Less keeps every fact and drops the animation." field="motion" options={[['normal', 'Normal'], ['less', 'Less']]} />
        <Celebrations />
        <Setting name="Spoken updates" hint="What a screen reader is told without asking." field="spoken" options={[['key', 'Key moments'], ['overs', 'Overs'], ['off', 'Off']]} />
      </section>
      <DeleteAccount />
      <p className="small mt-2">
        <Link to="/privacy" className="text">
          What we keep about you
        </Link>
      </p>
    </Page>
  );
}
