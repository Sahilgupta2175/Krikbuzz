import { chipOf, describeBall, type ChipKind } from '../lib/ball';
import type { Ball } from '../types/api';

const KIND: Record<ChipKind, string> = {
  dot: 'border-transparent bg-surface-2 text-secondary',
  runs: 'border-transparent bg-surface-2 text-primary',
  four: 'border-four text-four',
  six: 'border-six text-six',
  wicket: 'border-live bg-live text-on-accent',
  extra: 'border-warning text-warning',
};

// The text on the chip always says what happened (W, 4, wd...), so it never relies on colour alone
export function BallChip({ ball }: { ball: Ball }) {
  const { text, kind } = chipOf(ball);
  return (
    <span
      role="img"
      aria-label={describeBall(ball)}
      className={`tabular inline-flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold ${KIND[kind]}`}
    >
      {text}
    </span>
  );
}
