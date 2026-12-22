import { ConnectionStatus } from '../../components/ConnectionStatus';
import { situation } from '../../lib/situation';
import { useLiveMatch } from '../../stores/live-match';
import type { Current } from './use-current';

const Rate = ({ label, value }: { label: string; value: number }) => (
  <div className="flex items-baseline gap-1.5 text-xs text-mist tab:flex-col tab:gap-0 tab:text-[13px] desk:flex-row desk:items-baseline desk:gap-2 not-first:border-l not-first:border-[#66877d] not-first:pl-[11px] tab:not-first:pl-3 desk:not-first:pl-[23px]">
    <dt>{label}</dt>
    <dd className="text-sm font-bold text-paper tabular-nums tab:text-lg">{value.toFixed(2)}</dd>
  </div>
);

// The one solid block on the page: what the batting side needs, in a sentence. On the sections without the big
// score (`withScore`) it carries the score too and stays at the top, so the match is never out of sight.
export function ChaseStrip({ current, withScore = false }: { current: Current; withScore?: boolean }) {
  const conn = useLiveMatch((s) => s.conn);
  const { score, batting, result } = current;
  const required = result ? null : (score?.required_run_rate ?? null);

  return (
    <section
      aria-label={score?.target ? 'The chase' : 'The innings so far'}
      className={`on-ink bg-ink px-3 pt-[13px] pb-3 text-paper sm:px-4 tab:flex tab:items-center tab:justify-between tab:gap-[18px] tab:px-5 tab:py-[18px] desk:px-7 desk:py-5 ${withScore ? 'sticky top-0 z-10' : ''}`}
    >
      {withScore && (
        <div className="flex items-baseline justify-between gap-4 max-tab:mb-1.5 tab:border-r tab:border-[#66877d] tab:pr-[18px] desk:pr-7">
          <div className="flex min-w-0 items-baseline gap-2.5 tab:block">
            {/* One line always: a longer word beside it ("Reconnecting…") must not push the page down */}
            <h1 className="min-w-0 truncate text-sm font-bold text-mist">{batting}</h1>
            <p className="text-[26px] leading-none font-bold tracking-[-0.06em] whitespace-nowrap tabular-nums tab:mt-1 tab:text-[34px]">
              <span className="sr-only">{score ? `${score.runs} for ${score.wickets}, ${score.overs} overs` : 'No score yet'}</span>
              <span aria-hidden="true">
                {score ? `${score.runs}/${score.wickets}` : '–'}
                {score && <span className="ml-2 text-sm font-normal tracking-normal text-mist">{score.overs}</span>}
              </span>
            </p>
          </div>
          <div className="tab:hidden">
            <ConnectionStatus state={conn} onInk />
          </div>
        </div>
      )}
      <p className={`flex-1 font-display leading-tight text-balance tracking-[-0.025em] ${withScore ? 'text-lg tab:text-[22px]' : 'text-[clamp(20px,5.7vw,27px)] tab:text-[clamp(23px,2.42vw,32px)]'}`}>
        {situation(current).map((p, i) =>
          p.strong ? (
            <strong key={i} className="font-bold text-butter italic tabular-nums">
              {p.text}
            </strong>
          ) : (
            <span key={i}>{p.text}</span>
          ),
        )}
      </p>
      {score && score.legal_balls > 0 && (
        <dl className={`mt-2 flex shrink-0 items-baseline gap-[11px] tab:mt-0 tab:gap-3 desk:gap-[23px] ${withScore ? 'max-tab:hidden' : ''}`}>
          <Rate label="Run rate" value={score.run_rate} />
          {required !== null && required > 0 && <Rate label="Required" value={required} />}
        </dl>
      )}
    </section>
  );
}
