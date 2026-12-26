import { flushSync } from 'react-dom';
import { lessMovement, useSettings } from '../stores/settings';
import { Icon } from './Icon';

/** Light or dark, with one press. The page fades from one to the other where the browser can do that. */
export function ThemeToggle() {
  const { theme, set } = useSettings();
  const next = theme === 'dark' ? 'light' : 'dark';
  const change = () => set({ theme: next });
  const press = () => {
    if (lessMovement() || !('startViewTransition' in document)) return change();
    document.startViewTransition(() => flushSync(change));
  };
  return (
    <button type="button" className="tool turn" aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`} onClick={press}>
      <Icon key={next} name={next === 'light' ? 'sun' : 'moon'} />
    </button>
  );
}
