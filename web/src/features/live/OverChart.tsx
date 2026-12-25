import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Over } from '../../lib/innings';
import { overTally } from '../../lib/story';
import { plural } from '../../lib/words';

type Props = {
  overs: Over[];
  /** The other innings, drawn as a line over each bar while the fan asked for it */
  other?: Over[];
  total: number;
  /** Runs at the top of the scale. Shared by both innings, so their bars can be compared. */
  top: number;
  selected: number;
  /** City of the innings on screen */
  team: string;
  following: boolean;
  onSelect: (over: number) => void;
};
const SLIDE_PX = 8; // below this a finger is tapping, or on its way to scroll the page

/** Runs in every over, and the way to move through the innings. One control: slide a finger, or use the arrow keys. */
export function OverChart({ overs, other, total, top, selected, team, following, onSelect }: Props) {
  const [at, setAt] = useState<number | null>(null); // the over under the finger
  const from = useRef<number | null>(null);
  const last = overs.length - 1;
  const clamp = (i: number) => Math.min(last, Math.max(0, i));
  const under = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return clamp(Math.floor(((e.clientX - box.left) / box.width) * total));
  };
  const shown = at ?? selected;
  const chosen = overs[selected] as Over;

  const onKeyDown = (e: KeyboardEvent) => {
    const to = { ArrowLeft: selected - 1, ArrowDown: selected - 1, ArrowRight: selected + 1, ArrowUp: selected + 1, Home: 0, End: last, PageDown: selected - 5, PageUp: selected + 5 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (clamp(to) !== selected) onSelect(clamp(to));
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (from.current === null) {
      if (e.pointerType === 'mouse') setAt(under(e));
    } else if (at !== null || Math.abs(e.clientX - from.current) > SLIDE_PX) setAt(under(e));
  };
  const leave = () => {
    from.current = null;
    setAt(null);
  };
  const height = (runs: number) => `max(3px, calc(${(runs / top).toFixed(3)} * var(--tall)))`;

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Overs"
      aria-valuemin={1}
      aria-valuemax={overs.length}
      aria-valuenow={selected + 1}
      aria-valuetext={`${team}, over ${selected + 1}, ${plural(chosen.runs, 'run')}, ${chosen.wickets > 0 ? plural(chosen.wickets, 'wicket') : 'no wicket'}${chosen.complete ? '' : ' so far'}.${following ? ' Latest.' : ''}`}
      className="chart"
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        from.current = e.clientX;
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => {
        onSelect(under(e));
        leave();
      }}
      onPointerLeave={leave}
      onPointerCancel={leave}
    >
      {Array.from({ length: total }, (_, i) => {
        const o = overs[i];
        const theirs = other?.[i];
        const on = i === shown;
        // Twenty numbers do not fit a phone: the first, every fifth and the open one, but never two side by side
        const numbered = on || ((i === 0 || i % 5 === 4) && Math.abs(i - shown) > 1);
        return (
          <span key={i} aria-hidden="true" className={`c ${on ? 'on' : ''}`}>
            {on && o && <span className="v">{o.runs}</span>}
            {o && Array.from({ length: Math.min(3, o.wickets) }, (_w, n) => <i key={n} className="w" />)}
            <i key={o ? 'bar' : 'none'} className={o ? 'b up' : 'b no'} style={o && { height: height(o.runs) }} />
            {theirs && <i className="o" style={{ bottom: `calc(22px + ${height(theirs.runs)})` }} />}
            {numbered && <span className="t">{i + 1}</span>}
          </span>
        );
      })}
      {at !== null && at !== selected && overs[at] && (
        <span aria-hidden="true" className="tip" style={{ bottom: '100%', left: `clamp(56px, ${((at + 0.5) / total) * 100}%, calc(100% - 56px))`, translate: '-50% 0' }}>
          Over {at + 1}, {overTally(overs[at])}
        </span>
      )}
    </div>
  );
}
