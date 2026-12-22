import { useRef, type KeyboardEvent } from 'react';
import type { Over } from '../../lib/innings';
import { overTally } from '../../lib/story';

type Props = {
  overs: Over[];
  total: number;
  /** Runs at the top of the scale. Shared by both innings, so their bars can be compared. */
  top: number;
  selected: number;
  /** The innings is finished: the overs left were never bowled */
  ended: boolean;
  onSelect: (over: number) => void;
};

function WicketMark({ count }: { count: number }) {
  return (
    <span
      className={`absolute bottom-full left-1/2 flex -translate-x-1/2 items-center justify-center rounded-full bg-red text-[11px] leading-none text-paper tab:top-1/2 tab:bottom-auto tab:left-[calc(100%+3px)] tab:translate-x-0 tab:-translate-y-1/2 ${count > 1 ? 'size-[15px]' : 'size-1.5 tab:size-[7px]'}`}
    >
      {count > 1 && count}
    </span>
  );
}

// Runs in every over, and the way to move through the innings: one bar is one button.
export function OverChart({ overs, total, top, selected, ended, onSelect }: Props) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const last = overs.length - 1;

  const onKeyDown = (e: KeyboardEvent) => {
    const to = { ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (to < 0 || to > last) return;
    onSelect(to);
    refs.current[to]?.focus();
  };

  return (
    <div
      role="group"
      aria-label="Runs in each over. Choose an over to read its story. The left and right arrow keys move between overs."
      className="relative isolate grid pt-1.5 before:absolute before:inset-x-0 before:bottom-[24px] before:-z-10 before:border-t before:border-rule tab:pt-0.5 tab:before:bottom-[29px]"
      style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: total }, (_, i) => {
        const o = overs[i];
        const chosen = o !== undefined && i === selected;
        const label = o ? `Over ${i + 1}, ${overTally(o)}${o.complete ? '' : ' so far'}` : `Over ${i + 1}, ${ended ? 'not bowled' : 'yet to be bowled'}`;
        const fill = chosen ? 'border-orange bg-orange' : 'border-ink bg-ink group-hover:scale-x-[1.12]';
        // On a phone twenty numbers do not fit: every fifth one and the selected one stay
        const numbered = i === 0 || (i + 1) % 5 === 0 || chosen;
        return (
          <button
            key={i}
            type="button"
            ref={(el) => {
              refs.current[i] = el;
            }}
            disabled={!o}
            aria-pressed={o ? chosen : undefined}
            tabIndex={chosen ? 0 : -1}
            onClick={() => onSelect(i)}
            onKeyDown={onKeyDown}
            className="group relative flex h-[119px] min-w-0 flex-col items-center justify-end outline-offset-0 tab:h-[148px]"
          >
            <span className="sr-only">{label}</span>
            {o && (
              <span aria-hidden="true" className={`relative mb-1 text-[11px] leading-tight font-bold tracking-[-0.05em] tabular-nums sm:text-xs tab:text-sm ${chosen ? 'text-red' : ''}`}>
                {o.runs}
                {o.wickets > 0 && <WicketMark count={o.wickets} />}
              </span>
            )}
            <span
              className={`w-[70%] transition-transform duration-150 tab:w-[66%] ${
                o ? `origin-bottom animate-grow border ${o.complete ? fill : `${fill} [background-image:repeating-linear-gradient(0deg,var(--color-paper)_0_2px,transparent_2px_5px)]`}` : 'hatch'
              } [height:calc(var(--share)*62px)] tab:[height:calc(var(--share)*88px)]`}
              style={{ '--share': o ? Math.max(o.runs / top, 0) : 0.7 } as React.CSSProperties}
            />
            <span
              aria-hidden="true"
              className={`text-xs leading-6 tabular-nums tab:leading-[29px] ${chosen ? 'font-bold text-red underline decoration-2 underline-offset-3' : 'text-quiet'} ${numbered ? '' : 'max-tab:invisible'}`}
            >
              {i + 1}
            </span>
          </button>
        );
      })}
    </div>
  );
}
