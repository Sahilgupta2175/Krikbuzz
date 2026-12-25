import { ConnectionStatus } from '../../components/ConnectionStatus';
import { Stadium } from '../../components/Stadium';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';
import type { Current } from './use-current';

const Divider = () => <span aria-hidden="true" className="mx-0.5 h-[13px] border-l border-rule tab:mx-1" />;

// The present, at a glance: who is batting, the score, the overs. The biggest thing on the page (docs/03 section 1).
// Numbers come straight from the server's score for the latest ball.
export function ScoreHero({ match, current }: { match: MatchDetail; current: Current }) {
  const conn = useLiveMatch((s) => s.conn);
  const { score, batting, bowling, first, lastResult, inningsName, paused } = current;

  return (
    <section aria-label="Current score" className="relative isolate overflow-hidden tab:grid tab:grid-cols-[1.08fr_1fr] tab:items-center">
      <div className="pt-[22px] pb-[18px] tab:pt-[29px] tab:pb-7">
        <div className="flex items-center gap-2 tab:gap-2.5">
          {match.status === 'live' || conn !== 'live' ? <ConnectionStatus state={conn} paused={paused} /> : <p className="kicker text-quiet">{match.status === 'completed' ? 'Result' : 'Upcoming'}</p>}
          <Divider />
          <p className="kicker truncate">{[match.format, inningsName].filter(Boolean).join(' / ')}</p>
        </div>

        <h1 className="headline mt-[11px] text-[clamp(25px,6.9vw,37px)] tab:mt-3.5 tab:text-[clamp(30px,3.2vw,45px)]">
          {score ? (
            batting
          ) : (
            <>
              {match.team_a} <span className="font-normal text-quiet">v</span> {match.team_b}
            </>
          )}
        </h1>

        {score ? (
          <>
            <p className="mt-px mb-[9px] flex flex-col items-start gap-2 leading-none tab:mt-0.5 tab:mb-[11px] tab:flex-row tab:items-center tab:gap-5 desk:gap-7">
              <span className="sr-only">{`${score.runs} for ${score.wickets}`}</span>
              <span aria-hidden="true" className="-ml-[.045em] text-[clamp(65px,17vw,88px)] font-bold tracking-[-0.092em] whitespace-nowrap tabular-nums tab:text-[clamp(100px,10vw,141px)]">
                {score.runs}
                <span className="mx-[.055em] text-[.94em] font-normal text-red">/</span>
                {score.wickets}
              </span>
              <span className="flex items-baseline gap-1.5 text-base font-bold tabular-nums tab:flex-col tab:items-start tab:gap-[7px] tab:border-l tab:border-rule tab:pl-[13px] tab:text-2xl desk:pl-6 desk:text-[29px]">
                {score.overs}
                <span className="kicker text-quiet">overs</span>
              </span>
            </p>
            <p className="max-w-[58%] text-[13px] text-quiet tab:max-w-none tab:text-base">
              {first ? (
                <>
                  {first.batting_team} <strong className="text-ink tabular-nums">{`${first.runs}/${first.wickets}`}</strong>
                </>
              ) : (
                <>v {bowling}</>
              )}
              {lastResult && <span className="block text-[13px]">Last match: {lastResult}</span>}
            </p>
          </>
        ) : (
          <p className="mt-3 mb-6 max-w-[58%] text-quiet tab:mb-16">
            {match.format}, {match.overs_per_innings} overs a side
          </p>
        )}
      </div>
      <div className="absolute right-[-2px] bottom-0 -z-10 h-[85%] w-[42%] sm:right-[-12px] sm:w-[46%] tab:relative tab:right-0 tab:z-0 tab:h-full tab:w-auto tab:self-stretch">
        <Stadium team={match.team_a} className="absolute inset-0 size-full" />
      </div>
    </section>
  );
}
