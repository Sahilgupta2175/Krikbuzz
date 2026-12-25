import { chipOf, describeBall, type ChipKind } from '../lib/ball';
import type { Ball } from '../types/api';

const LOOK: Record<ChipKind, string> = { dot: 'b0', runs: '', four: 'b4', six: 'b6', wicket: 'bw', extra: 'bx' };

/** One delivery. The symbol says what happened, so it never relies on the colour. `fresh`: it has just been bowled. */
export function BallMark({ ball, fresh = false }: { ball: Ball; fresh?: boolean }) {
  const { text, kind } = chipOf(ball);
  const name = describeBall(ball);
  return (
    <span role="img" aria-label={name} title={name} className={`ball ${LOOK[kind]} ${fresh ? 'land' : ''}`}>
      {kind !== 'dot' && text}
    </span>
  );
}

/**
 * An over in the order it was bowled. Extras make it longer than six; `toCome` adds empty rings.
 * Always one line, with smaller marks when there are many, and every place keeps its element: the page below never moves.
 */
export function OverMarks({ balls, toCome = 0, fresh }: { balls: Ball[]; toCome?: number; fresh?: number }) {
  return (
    <ol className="marks">
      {Array.from({ length: balls.length + toCome }, (_, i) => {
        const b = balls[i];
        return (
          <li key={i} aria-hidden={b ? undefined : true}>
            {b ? <BallMark key={b.seq} ball={b} fresh={b.seq === fresh} /> : <span className="ball bn" />}
          </li>
        );
      })}
    </ol>
  );
}
