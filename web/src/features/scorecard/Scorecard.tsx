import { useState } from 'react';
import { BallMark } from '../../components/BallMark';
import { EmptyState } from '../../components/EmptyState';
import { Segments } from '../../components/Segments';
import { Skeleton } from '../../components/Skeleton';
import { cardOf, oversText, perHundred, perOver, type Card } from '../../lib/innings';
import type { OverRef } from '../../lib/over-ref';
import { useLiveMatch } from '../../stores/live-match';
import type { Ball, MatchDetail } from '../../types/api';
import { InningsReport } from '../live/InningsReport';
import type { Current } from '../live/use-current';
import { useInningsChoices } from '../live/use-over-history';
import { Compare } from './Compare';

function Batting({ card, last, team, result }: { card: Card; last: Ball; team: string; result?: string | null }) {
  const { extras } = card;
  const parts = [extras.wides && `${extras.wides} wd`, extras.noballs && `${extras.noballs} nb`, extras.byes && `${extras.byes} b`, extras.legbyes && `${extras.legbyes} lb`].filter(Boolean);
  return (
    <section aria-label={`${team} batting`} className="card">
      <div className="h2 num flex justify-between gap-3">
        <h2>{team}</h2>
        <p>
          {`${last.score.runs}/${last.score.wickets}`} <span className="soft text-base font-normal">{last.score.overs} overs</span>
        </p>
      </div>
      {result && <p className="mt-1 font-semibold">{result}</p>}
      <table className="table mt-2">
        <thead>
          <tr>
            <th scope="col">Batter</th>
            <th scope="col">Runs</th>
            <th scope="col">Balls</th>
            <th scope="col">4s</th>
            <th scope="col">6s</th>
            <th scope="col" className="max-[479px]:hidden">
              Rate
            </th>
          </tr>
        </thead>
        <tbody>
          {card.batters.map((b) => (
            <tr key={b.name}>
              <th scope="row">
                <span className={b.out ? '' : 'font-semibold'}>{b.name}</span>
                <span className="small soft block">{b.out ?? 'not out'}</span>
              </th>
              <td>
                <b>{b.runs}</b>
              </td>
              <td>{b.balls}</td>
              <td>{b.fours}</td>
              <td>{b.sixes}</td>
              <td className="max-[479px]:hidden" style={{ width: 64 }}>
                {perHundred(b.runs, b.balls)}
              </td>
            </tr>
          ))}
          <tr>
            <th scope="row">Extras {parts.length > 0 && <span className="small soft">({parts.join(', ')})</span>}</th>
            <td>
              <b>{extras.total}</b>
            </td>
            <td colSpan={4} />
          </tr>
        </tbody>
      </table>
    </section>
  );
}

const Bowling = ({ card }: { card: Card }) => (
  <section aria-label="Bowling" className="card">
    <table className="table">
      <caption className="sr-only">Bowling</caption>
      <thead>
        <tr>
          <th scope="col">Bowler</th>
          <th scope="col">Overs</th>
          <th scope="col" className="max-md:hidden">
            Mdns
          </th>
          <th scope="col">Runs</th>
          <th scope="col">Wkts</th>
          <th scope="col">Per over</th>
        </tr>
      </thead>
      <tbody>
        {card.bowlers.map((b) => (
          <tr key={b.name}>
            <th scope="row">{b.name}</th>
            <td>{oversText(b.legal)}</td>
            <td className="max-md:hidden">{b.maidens}</td>
            <td>{b.runs}</td>
            <td>
              <b>{b.wickets}</b>
            </td>
            <td style={{ width: 66 }}>{perOver(b.runs, b.legal)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </section>
);

function Wickets({ balls, card, onOpen }: { balls: Ball[]; card: Card; onOpen?: (ref: OverRef) => void }) {
  const now = card.stands.at(-1);
  return (
    <section aria-labelledby="wickets-title" className="card">
      <h2 id="wickets-title" className="h3">
        Wickets
      </h2>
      <ul className="lines num">
        {balls
          .filter((b) => b.wicket)
          .map((b) => (
            <li key={b.seq}>
              <button type="button" className="flex min-h-[52px] w-full items-center gap-3 py-1.5 text-left" disabled={!onOpen} onClick={() => onOpen?.({ innings: b.innings, over: b.over })}>
                <BallMark ball={b} />
                <span className="flex-1">
                  {b.batter}
                  <span className="small soft block">partnership of {card.stands[b.score.wickets - 1]?.runs ?? 0}</span>
                </span>
                <b>{`${b.score.runs}/${b.score.wickets}`}</b>
                <span className="soft w-[76px] text-right">over {b.over + 1}</span>
              </button>
            </li>
          ))}
      </ul>
      {card.falls.length === 0 && <p className="soft">No wicket has fallen.</p>}
      {now?.unbroken && (
        <p className="small soft num mt-2">
          {now.names.join(' and ')}: {now.runs} from {now.balls} balls, unbroken
        </p>
      )}
    </section>
  );
}

type Props = {
  match: MatchDetail;
  current: Current;
  /** ?tab=compare. Left out offline, where the segment stays inside this page. */
  compare?: boolean;
  onCompare?: (on: boolean) => void;
  onOpen?: (ref: OverRef) => void;
};

// The full card of an innings, added up from the recorded balls
export function Scorecard({ match, current, compare = false, onCompare, onOpen }: Props) {
  const balls = useLiveMatch((s) => s.balls);
  const ready = useLiveMatch((s) => s.ready);
  const choices = useInningsChoices(match);
  const [picked, setPicked] = useState<number | null>(null);

  const innings = choices.find((c) => c.innings === picked)?.innings ?? choices.at(-1)?.innings;
  if (innings === undefined) return ready ? <EmptyState title="No scorecard yet." hint="It fills in from the first ball." /> : <Skeleton lines={6} label="Loading the scorecard" />;
  const mine = balls.filter((b) => b.innings === innings);
  const card = cardOf(mine);
  const comparing = compare && current.first !== undefined;
  const options = [...choices.toReversed().map((c) => ({ id: String(c.innings), label: c.label })), ...(current.first && onCompare ? [{ id: 'compare', label: 'Compare' }] : [])];

  return (
    <div className="stack main">
      {options.length > 1 && (
        <div className="max-w-full overflow-x-auto p-0.5">
          <Segments
            label="Innings"
            options={options}
            value={comparing ? 'compare' : String(innings)}
            onChange={(id) => {
              if (id !== 'compare') setPicked(Number(id));
              if ((id === 'compare') !== compare) onCompare?.(id === 'compare');
            }}
          />
        </div>
      )}
      {comparing ? (
        <Compare current={current} />
      ) : (
        <>
          <Batting card={card} last={mine.at(-1) as Ball} team={(choices.find((c) => c.innings === innings)?.label ?? '').replace(', last match', '')} result={match.innings.find((i) => i.number === innings)?.result} />
          <Bowling card={card} />
          <Wickets balls={mine} card={card} onOpen={onOpen} />
          <InningsReport match={match} innings={innings} />
        </>
      )}
    </div>
  );
}
