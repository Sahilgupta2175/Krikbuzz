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

/** An over in the order it was bowled. Extras make it longer than six; `toCome` adds empty rings. */
export function OverMarks({ balls, toCome = 0, fresh }: { balls: Ball[]; toCome?: number; fresh?: number }) {
  return (
    <ol className="flex flex-wrap gap-1">
      {balls.map((b) => (
        <li key={b.seq}>
          <BallMark ball={b} fresh={b.seq === fresh} />
        </li>
      ))}
      {Array.from({ length: toCome }, (_, i) => (
        <li key={`to-come-${i}`} aria-hidden="true" className="ball bn" />
      ))}
    </ol>
  );
}
