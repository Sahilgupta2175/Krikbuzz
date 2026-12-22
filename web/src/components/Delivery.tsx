import { chipOf, describeBall, type ChipKind } from '../lib/ball';
import type { Ball } from '../types/api';

const KIND: Record<ChipKind, string> = {
  dot: 'border-rule bg-leaf',
  runs: 'border-rule bg-leaf',
  extra: 'border-rule bg-leaf text-quiet',
  four: 'border-rule bg-sage',
  six: 'border-ink bg-ink text-paper',
  wicket: 'border-red bg-red text-paper',
};

/** One square of the scorebook. The symbol always says what happened, so it never relies on the colour. */
export function Delivery({ ball, className = '' }: { ball: Ball; className?: string }) {
  const { text, kind } = chipOf(ball);
  return (
    <span
      role="img"
      aria-label={describeBall(ball)}
      className={`flex items-center justify-center border leading-none font-bold tabular-nums ${text.length > 1 ? 'text-[13px]' : 'text-lg tab:text-xl'} ${KIND[kind]} ${className}`}
    >
      {text}
    </span>
  );
}

/** An over as joined squares. Extras make it longer than six; `toCome` adds hatched squares for balls not bowled yet. */
export function DeliveryStrip({ balls, toCome = 0, height = 'h-11 desk:h-13' }: { balls: Ball[]; toCome?: number; height?: string }) {
  const n = balls.length + toCome;
  const cols = n > 8 ? Math.ceil(n / 2) : n;
  return (
    <ol className="grid w-full pt-px pl-px" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: `${cols * 53}px` }}>
      {balls.map((b) => (
        <li key={b.seq} className="-mt-px -ml-px animate-land">
          <Delivery ball={b} className={height} />
        </li>
      ))}
      {Array.from({ length: toCome }, (_, i) => (
        <li key={`to-come-${i}`} aria-hidden="true" className={`hatch -mt-px -ml-px border border-rule ${height}`} />
      ))}
    </ol>
  );
}
