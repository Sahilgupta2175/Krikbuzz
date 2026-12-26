import type { ReactNode } from 'react';

/** A labelled input with its hint or its error */
export function Field(props: {
  id: string; label: string; type?: string; value: string; onChange: (v: string) => void; error?: string;
  autoComplete: string; hint?: string; minLength?: number; maxLength?: number; trailing?: ReactNode;
}) {
  const describedBy = [props.error ? `${props.id}-error` : '', props.hint && !props.error ? `${props.id}-hint` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label htmlFor={props.id} className="mb-1 block font-semibold">
        {props.label}
      </label>
      <div className="flex">
        <input
          id={props.id}
          name={props.id}
          type={props.type ?? 'text'}
          required
          autoComplete={props.autoComplete}
          minLength={props.minLength}
          maxLength={props.maxLength}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          aria-invalid={props.error ? true : undefined}
          aria-describedby={describedBy}
          className="input flex-1"
        />
        {props.trailing}
      </div>
      {props.hint && !props.error && (
        <p id={`${props.id}-hint`} className="small soft mt-1">
          {props.hint}
        </p>
      )}
      {props.error && (
        <p id={`${props.id}-error`} className="small mt-1 font-semibold text-err">
          {props.error}
        </p>
      )}
    </div>
  );
}
