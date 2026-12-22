import type { ReactNode } from 'react';
import { DeliveryStrip } from '../../components/Delivery';
import { InningsChoice } from '../../components/InningsChoice';
import { inningsOver, type Over } from '../../lib/innings';
import type { OverRef } from '../../lib/over-ref';
import { headline, movement, overTally } from '../../lib/story';
import { plural } from '../../lib/words';
import { OverChart } from './OverChart';
import type { OverHistory } from './use-over-history';

const Key = ({ mark, children }: { mark: string; children: ReactNode }) => (
  <li className="flex items-center gap-1.5">
    <span aria-hidden="true" className={`size-2.5 ${mark}`} />
    {children}
  </li>
);

function Step({ label, onClick, disabled, d }: { label: string; onClick: () => void; disabled: boolean; d: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-11 shrink-0 place-items-center rounded-full border border-ink transition-colors duration-150 enabled:hover:bg-ink enabled:hover:text-paper disabled:opacity-35"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[21px]" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d={d} />
      </svg>
    </button>
  );
}

type Props = {
  history: OverHistory;
  oversPerInnings: number;
  /** Carry the over on screen into another section. Left out when there is no server to talk to. */
  onAsk?: (ref: OverRef) => void;
  onShare?: (ref: OverRef) => void;
};

// The lower half of the page: history. The chart is the navigation, the story explains the chosen over, and the
// squares prove it. Choosing an over never touches the score, the chase or the copied text above.
export function OverByOver({ history, oversPerInnings, onAsk, onShare }: Props) {
  const { overs, over, top, following, select, choices, shown, showInnings } = history;
  const ended = inningsOver((overs.at(-1) as Over).after, oversPerInnings);
  const ref = { innings: over.innings, over: over.over };
  const at = over.complete ? `After ${plural(over.over + 1, 'over')}` : `${over.after.overs} overs`;

  return (
    <section aria-labelledby="overs-title">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pt-[23px] tab:pt-7">
        <h2 id="overs-title" className="headline text-[22px] sm:text-[25px] tab:text-[31px]">
          Over by over
        </h2>
        <ul className="flex gap-3 text-xs text-quiet tab:gap-4 tab:text-[13px]">
          <Key mark="bg-ink">Runs</Key>
          <Key mark="rounded-full bg-red">Wicket</Key>
          <Key mark="bg-orange">Selected</Key>
        </ul>
        {choices.length > 1 && <InningsChoice choices={choices} value={shown} onChange={showInnings} />}
      </div>

      <OverChart key={shown} overs={overs} total={oversPerInnings} top={top} selected={over.over} ended={ended} onSelect={(i) => select({ innings: shown, over: i })} />

      <div className="mt-2 grid gap-x-[18px] gap-y-4 border-t-[1.5px] border-ink pt-[18px] pb-3 tab:mt-[13px] tab:grid-cols-2 tab:items-center tab:pt-6 desk:grid-cols-[1.25fr_1fr] desk:gap-x-8">
        <div key={`${over.innings}.${over.over}`} className="min-h-[104px] animate-fade">
          <p className="kicker flex items-center gap-2 text-red">
            Over {over.over + 1} <span aria-hidden="true" className="w-[17px] border-t border-current" /> {overTally(over)}
          </p>
          <h3 className="headline my-[7px] text-[clamp(22px,5.6vw,30px)] tracking-[-0.03em] italic tab:text-[clamp(26px,2.3vw,33px)]">{headline(over)}</h3>
          <p className="text-sm text-quiet tabular-nums tab:text-base">
            {movement(over, oversPerInnings)} Bowled by {(over.balls[0] as Over['balls'][number]).bowler}.
          </p>
        </div>
        <div>
          <div className="flex items-center justify-between gap-2 tab:gap-3">
            <DeliveryStrip balls={over.balls} toCome={over.complete ? 0 : 6 - over.balls.filter((b) => b.legal).length} />
            <div className="flex gap-[7px]">
              <Step label="Previous over" d="m14 5-7 7 7 7" disabled={over.over === 0} onClick={() => select({ innings: shown, over: over.over - 1 })} />
              <Step label="Next over" d="m10 5 7 7-7 7" disabled={over.over >= overs.length - 1} onClick={() => select({ innings: shown, over: over.over + 1 })} />
            </div>
          </div>
          <div className="flex min-h-11 items-center justify-between gap-3 text-[13px] text-quiet">
            <p className="tabular-nums">
              {at} · {`${over.after.runs}/${over.after.wickets}`}
            </p>
            {following ? (
              <p>{over.complete ? 'Latest over' : 'Being bowled now'}</p>
            ) : (
              <button type="button" className="link tap text-ink" onClick={() => select(null)}>
                Back to latest
              </button>
            )}
          </div>
        </div>
        {onAsk && onShare && (
          <div className="-mt-2 flex gap-6 text-sm tab:col-span-2 tab:-mt-4">
            <button type="button" className="link tap" onClick={() => onAsk(ref)}>
              Ask about this over
            </button>
            <button type="button" className="link tap" onClick={() => onShare(ref)}>
              Share in chat
            </button>
          </div>
        )}
      </div>

      {/* Said once, and only for a choice the reader made: following the live overs is announced by the page itself */}
      <p role="status" className="sr-only">
        {following ? '' : `Over ${over.over + 1}, ${overTally(over)}. ${headline(over)} ${movement(over, oversPerInnings)}`}
      </p>

      <details className="border-t border-rule">
        <summary className="link tap text-sm">Over by over as a table</summary>
        <div className="overflow-x-auto pb-4">
          <table className="w-full max-w-md text-left text-sm tabular-nums">
            <thead className="border-b border-ink text-quiet">
              <tr>
                <th scope="col" className="py-2 font-normal">Over</th>
                <th scope="col" className="py-2 text-right font-normal">Runs</th>
                <th scope="col" className="py-2 text-right font-normal">Wickets</th>
                <th scope="col" className="py-2 text-right font-normal">Score</th>
              </tr>
            </thead>
            <tbody>
              {overs.map((o) => (
                <tr key={o.over} className="border-b border-rule">
                  <th scope="row" className="py-1.5 font-normal">
                    {o.over + 1}
                    {!o.complete && ' (so far)'}
                  </th>
                  <td className="py-1.5 text-right">{o.runs}</td>
                  <td className="py-1.5 text-right">{o.wickets}</td>
                  <td className="py-1.5 text-right font-bold">{`${o.after.runs}/${o.after.wickets}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
