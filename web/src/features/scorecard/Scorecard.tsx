import { useState } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { InningsChoice } from '../../components/InningsChoice';
import { Skeleton } from '../../components/Skeleton';
import { cardOf, oversText, perHundred, perOver, type Card } from '../../lib/innings';
import { ordinal, plural } from '../../lib/words';
import { useLiveMatch } from '../../stores/live-match';
import type { Ball, MatchDetail } from '../../types/api';
import { useInningsChoices } from '../live/use-over-history';

const Th = ({ children, wide = false }: { children: string; wide?: boolean }) => (
  <th scope="col" className={`py-2 font-normal ${wide ? 'text-left' : 'w-10 text-right tab:w-14'}`}>
    {children}
  </th>
);
const Td = ({ children, strong = false }: { children: string | number; strong?: boolean }) => <td className={`py-2.5 text-right align-top ${strong ? 'font-bold' : ''}`}>{children}</td>;

function Batting({ card, last }: { card: Card; last: Ball }) {
  const { extras } = card;
  const parts = [
    extras.wides && `${extras.wides} wd`, extras.noballs && `${extras.noballs} nb`, extras.byes && `${extras.byes} b`, extras.legbyes && `${extras.legbyes} lb`,
  ].filter(Boolean);
  return (
    <table className="w-full text-[15px] tabular-nums">
      <caption className="headline pb-1 text-left text-[22px] sm:text-[25px]">Batting</caption>
      <thead className="border-b border-ink text-[13px] text-quiet">
        <tr>
          <Th wide>Batter</Th>
          <Th>Runs</Th>
          <Th>Balls</Th>
          <Th>4s</Th>
          <Th>6s</Th>
          <th scope="col" className="hidden w-20 py-2 text-right font-normal tab:table-cell">Strike rate</th>
        </tr>
      </thead>
      <tbody>
        {card.batters.map((b) => (
          <tr key={b.name} className="border-b border-rule">
            <th scope="row" className="py-2.5 text-left font-normal">
              <span className={b.out ? '' : 'font-bold'}>{b.name}</span>
              <span className="block text-[13px] text-quiet">{b.out ?? 'not out'}</span>
            </th>
            <Td strong>{b.runs}</Td>
            <Td>{b.balls}</Td>
            <Td>{b.fours}</Td>
            <Td>{b.sixes}</Td>
            <td className="hidden py-2.5 text-right align-top tab:table-cell">{perHundred(b.runs, b.balls)}</td>
          </tr>
        ))}
        <tr className="border-b border-rule">
          <th scope="row" className="py-2.5 text-left font-normal">
            Extras {parts.length > 0 && <span className="text-[13px] text-quiet">({parts.join(', ')})</span>}
          </th>
          <Td strong>{extras.total}</Td>
          <td colSpan={4} />
        </tr>
        <tr className="border-b-2 border-ink">
          <th scope="row" className="py-2.5 text-left">
            Total <span className="text-[13px] font-normal text-quiet">({last.score.overs} overs)</span>
          </th>
          <td colSpan={5} className="py-2.5 text-left font-bold">
            <span className="inline-block w-10 text-right tab:w-14">{`${last.score.runs}/${last.score.wickets}`}</span>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

function Bowling({ card }: { card: Card }) {
  return (
    <table className="w-full text-[15px] tabular-nums">
      <caption className="headline pb-1 text-left text-[22px] sm:text-[25px]">Bowling</caption>
      <thead className="border-b border-ink text-[13px] text-quiet">
        <tr>
          <Th wide>Bowler</Th>
          <Th>Overs</Th>
          <Th>Mdns</Th>
          <Th>Runs</Th>
          <Th>Wkts</Th>
          <th scope="col" className="w-13 py-2 text-right font-normal tab:w-14">Econ</th>
        </tr>
      </thead>
      <tbody>
        {card.bowlers.map((b) => (
          <tr key={b.name} className="border-b border-rule">
            <th scope="row" className="py-2.5 text-left font-normal">
              {b.name}
            </th>
            <Td>{oversText(b.legal)}</Td>
            <Td>{b.maidens}</Td>
            <Td>{b.runs}</Td>
            <Td strong>{b.wickets}</Td>
            <Td>{perOver(b.runs, b.legal)}</Td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Partnerships({ card }: { card: Card }) {
  const most = Math.max(1, ...card.stands.map((s) => s.runs));
  return (
    <section aria-labelledby="stands-title">
      <h2 id="stands-title" className="headline text-[22px] sm:text-[25px]">
        Partnerships
      </h2>
      <ol className="mt-2 border-t border-ink">
        {card.stands.map((s) => (
          <li key={s.wicket} className="border-b border-rule py-2.5 text-[15px] tabular-nums">
            <div className="flex justify-between gap-3">
              <span>
                <span className="text-quiet">{ordinal(s.wicket)}</span> {s.names.join(' and ')}
              </span>
              <span className="shrink-0">
                <strong>{s.runs}</strong> <span className="text-[13px] text-quiet">({s.balls}){s.unbroken && ' unbroken'}</span>
              </span>
            </div>
            <span aria-hidden="true" className="mt-1.5 block h-1.5 bg-ink" style={{ width: `${(s.runs / most) * 100}%` }} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function Falls({ card }: { card: Card }) {
  return (
    <section aria-labelledby="falls-title">
      <h2 id="falls-title" className="headline text-[22px] sm:text-[25px]">
        Fall of wickets
      </h2>
      {card.falls.length === 0 ? (
        <p className="mt-2 text-quiet">No wicket has fallen.</p>
      ) : (
        <ol className="mt-2 border-t border-ink">
          {card.falls.map((f) => (
            <li key={f.wicket} className="flex justify-between gap-3 border-b border-rule py-2.5 text-[15px] tabular-nums">
              <span>
                <strong>{`${f.runs}/${f.wicket}`}</strong> {f.batter}
              </span>
              <span className="text-quiet">{plural(Number(f.overs), 'over')}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// The full card of an innings, added up from the recorded balls
export function Scorecard({ match }: { match: MatchDetail }) {
  const balls = useLiveMatch((s) => s.balls);
  const ready = useLiveMatch((s) => s.ready);
  const choices = useInningsChoices(match);
  const [picked, setPicked] = useState<number | null>(null);

  const innings = choices.find((c) => c.innings === picked)?.innings ?? choices.at(-1)?.innings;
  if (innings === undefined) {
    return ready ? <EmptyState title="No scorecard yet." hint="It fills in from the first ball." /> : <Skeleton className="mt-6 h-80 w-full" />;
  }
  const mine = balls.filter((b) => b.innings === innings);
  const card = cardOf(mine);

  return (
    <div className="pt-4">
      {choices.length > 1 && <InningsChoice choices={choices} value={innings} onChange={setPicked} />}
      <div className="mt-3 grid items-start gap-x-12 gap-y-8 pb-8 desk:grid-cols-2">
        <Batting card={card} last={mine.at(-1) as Ball} />
        <div className="space-y-8">
          <Bowling card={card} />
          <Partnerships card={card} />
          <Falls card={card} />
        </div>
      </div>
    </div>
  );
}
