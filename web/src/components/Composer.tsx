import type { FormEvent } from 'react';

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
};

/** One line of text and a button, with the characters used and the rate-limit countdown. Chat and Ask share it. */
export function Composer({ id, label, placeholder, value, onChange, onSubmit, max, wait, pending, action }: Props) {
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
        <button type="submit" disabled={!value.trim() || wait > 0 || pending} className="btn min-w-24 shrink-0 tabular-nums disabled:border-edge">
          {wait > 0 ? `Wait ${wait}s` : pending ? action.busy : action.idle}
        </button>
      </div>
      <p id={`${id}-count`} className={`mt-1 text-right text-xs tabular-nums ${value.length >= max - 20 ? 'font-bold text-red' : 'text-quiet'}`}>
        {value.length}/{max}
      </p>
      <p role="status" aria-live="polite" className="sr-only">
        {wait > 0 ? `Slow down. ${action.waiting} in ${wait} seconds.` : ''}
      </p>
    </form>
  );
}
