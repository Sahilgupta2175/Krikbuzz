import type { FormEvent } from 'react';
import type { Speech } from '../lib/use-speech';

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
      <div className="flex">
        <input
          id={id}
          value={value}
          maxLength={max}
          autoComplete="off"
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={`${id}-count`}
          className="field flex-1 border-r-0"
        />
        {voice?.supported && (
          <button
            type="button"
            aria-label="Ask by voice"
            aria-pressed={voice.listening}
            title={`Speak your question. ${SOUND}`}
            disabled={pending}
            onClick={voice.toggle}
            className={`grid size-11 shrink-0 place-items-center border border-r-0 border-edge ${voice.listening ? 'bg-red text-paper' : 'bg-leaf hover:enabled:bg-sage disabled:text-quiet'}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.9">
              {voice.listening ? (
                <rect x="6" y="6" width="12" height="12" fill="currentColor" />
              ) : (
                <>
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </>
              )}
            </svg>
          </button>
        )}
        <button type="submit" disabled={!value.trim() || wait > 0 || pending} className="btn min-w-24 shrink-0 tabular-nums disabled:border-edge">
          {wait > 0 ? `Wait ${wait}s` : pending ? action.busy : action.idle}
        </button>
      </div>
      <div className="mt-1 flex items-start gap-4 text-xs">
        {voice?.supported && (
          <p role="status" className={voice.problem ? 'text-red' : 'text-quiet'}>
            {voice.listening ? `Listening. ${SOUND}` : voice.problem}
          </p>
        )}
        <p id={`${id}-count`} className={`ml-auto tabular-nums ${value.length >= max - 20 ? 'font-bold text-red' : 'text-quiet'}`}>
          {value.length}/{max}
        </p>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {wait > 0 ? `Slow down. ${action.waiting} in ${wait} seconds.` : ''}
      </p>
    </form>
  );
}
