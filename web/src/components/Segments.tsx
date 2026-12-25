import type { KeyboardEvent, ReactNode } from 'react';

/** Arrow keys, Home and End for a row of controls that is one stop for the Tab key */
export function moveFocus(e: KeyboardEvent<HTMLElement>, choose: (index: number) => void) {
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"], [role="radio"]')];
  const i = all.indexOf(document.activeElement as HTMLElement);
  const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
  if (to === undefined || i < 0) return;
  e.preventDefault();
  const next = (to + all.length) % all.length;
  all[next]?.focus();
  choose(next);
}

type Props<T extends string> = { label: string; options: { id: T; label: string }[]; value: T; onChange: (id: T) => void };

/** The third level of navigation: "Predict | Leaderboard", the innings, "This match | Over 11" */
export function Segments<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="segs">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Settings use the same look, but they choose a value and show nothing else, so they are radio buttons */
export function Choice<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="radiogroup" tabIndex={-1} aria-label={label} className="segs" onKeyDown={(e) => moveFocus(e, (i) => onChange((options[i] as { id: T }).id))}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} tabIndex={o.id === value ? 0 : -1} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const Panel = ({ id, children }: { id: string; children: ReactNode }) => (
  <div key={id} role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} tabIndex={0} className="animate-fade outline-offset-8">
    {children}
  </div>
);
