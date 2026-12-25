import type { FormEvent } from 'react';
import type { Speech } from '../lib/use-speech';
import { Icon } from './Icon';

type Props = {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  max: number;
  /** Seconds until the server accepts another one */
  wait: number;
  pending: boolean;
  action: { idle: string; busy: string; waiting: string };
  /** Adds a microphone button, in browsers that can recognise speech */
  voice?: Speech;
};

const SOUND = 'Your browser may send the sound to a speech service.';

/** One line of text and a button, with the characters used and the rate-limit countdown. Chat and Ask share it. */
export function Composer({ id, label, placeholder, value, onChange, onSubmit, max, wait, pending, action, voice }: Props) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (value.trim() && wait === 0 && !pending) onSubmit();
  };
  return (
    <form onSubmit={submit}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="composer">
        <input
          id={id}
          value={value}
          maxLength={max}
          autoComplete="off"
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={`${id}-count`}
        />
        {voice?.supported && (
          <button type="button" aria-label="Ask by voice" aria-pressed={voice.listening} title={`Speak your question. ${SOUND}`} disabled={pending} onClick={voice.toggle} className={`btn round ${voice.listening ? 'solid' : 'bare'}`}>
            <Icon name="mic" />
          </button>
        )}
        <button type="submit" disabled={!value.trim() || wait > 0 || pending} className="btn solid num">
          {wait > 0 ? `Wait ${wait}s` : pending ? action.busy : action.idle}
        </button>
      </div>
      <div className="label mt-1 flex items-start gap-4 px-4 empty:hidden">
        {voice?.supported && (
          <p role="status" className={voice.problem ? 'text-err' : 'soft'}>
            {voice.listening ? `Listening. ${SOUND}` : voice.problem}
          </p>
        )}
        <p id={`${id}-count`} className={`num ml-auto ${value.length >= max - 20 ? 'font-semibold text-err' : 'sr-only'}`}>
          {value.length}/{max}
        </p>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {wait > 0 ? `Slow down. ${action.waiting} in ${wait} seconds.` : ''}
      </p>
    </form>
  );
}
