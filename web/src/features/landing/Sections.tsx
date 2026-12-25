import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { OverMarks } from '../../components/BallMark';
import { oversOf, type Over } from '../../lib/innings';
import { overParam } from '../../lib/over-ref';
import { headline, overTally } from '../../lib/story';
import { plural, shortTeam } from '../../lib/words';
import type { Ball, MatchSummary } from '../../types/api';
import { OverChart } from '../live/OverChart';
import { turn } from '../live/use-panel-turn';

/** What can be asked about an over, answered here from the same balls. The real thing is one press away. */
const QUESTIONS: [string, (o: Over) => string][] = [
  ['What happened?', (o) => `Over ${o.over + 1} went for ${overTally(o)}. ${(o.balls[0] as Ball).bowler} bowled it.`],
  ['Boundaries?', (o) => `It had ${plural(o.balls.filter((b) => b.runs_bat === 4).length, 'four')} and ${plural(o.balls.filter((b) => b.runs_bat === 6).length, 'six', 'sixes')}.`],
  ['Who will win?', () => "I don't have that in this match's data."],
];

// The working parts of the app, on the real match, so the page shows instead of telling
export function Sections({ match, balls }: { match: MatchSummary; balls: Ball[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [asked, setAsked] = useState(0);
  const plate = useRef<HTMLDivElement>(null);
  const overs = oversOf(balls, (balls[0] as Ball).innings, match.overs_per_innings);
  const over = overs.find((o) => o.over === picked) ?? overs.findLast((o) => o.complete) ?? overs.at(-1);
  if (!over) return null;
  const team = shortTeam(match.score?.batting_team ?? match.team_a);
  const [question, answer] = QUESTIONS[asked] as (typeof QUESTIONS)[number];

  return (
    <>
      <section className="section" aria-labelledby="s-chart">
        <div>
          <h2 id="s-chart" className="sh">
            The whole innings on one screen
          </h2>
          <p className="intro">One bar for every over. Open one, and its balls tell you what happened.</p>
        </div>
        <div className="card">
          <OverChart overs={overs} total={match.overs_per_innings} top={Math.max(12, ...overs.map((o) => o.runs))} selected={over.over} team={team} following={picked === null} onSelect={setPicked} />
          <div className="rule" />
          <p className="small soft num">
            Over {over.over + 1}, {overTally(over)}
          </p>
          <p className="h2 mb-3">{headline(over)}</p>
          <OverMarks balls={over.balls} />
        </div>
      </section>

      <section className="section slab" aria-labelledby="s-predict">
        <div>
          <h2 id="s-predict" className="sh">
            Call the next over
          </h2>
          <p className="intro">Pick a range before the over starts. 10 points if you are right, 3 if you are one range off. Points only: there is nothing to win or lose.</p>
        </div>
        <div className="keys">
          {['0–5', '6–10', '11+'].map((range) => (
            <Link key={range} to={`/match/${match.id}?tab=predict`} className="key">
              <span className="range">{range}</span>
              <span className="soft">runs in the next over</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="s-ask">
        <div>
          <h2 id="s-ask" className="sh">
            Ask, and see the proof
          </h2>
          <p className="intro">Every answer comes from the recorded balls. If it isn&apos;t recorded, the answer says so.</p>
          <div className="chips mt-5">
            {QUESTIONS.map(([q], i) => (
              <button key={q} type="button" aria-pressed={i === asked} className={`btn ${i === asked ? 'solid' : ''}`} onClick={() => plate.current && turn(plate.current, () => setAsked(i))}>
                {q}
              </button>
            ))}
          </div>
        </div>
        <div ref={plate} className="card" aria-live="polite">
          <p className="soft">{question}</p>
          <p className="h2 mt-0.5 mb-3">{answer(over)}</p>
          <OverMarks balls={over.balls} />
          <Link to={`/match/${match.id}?tab=ask&over=${overParam(over)}`} className="text mt-2">
            Ask your own question
          </Link>
        </div>
      </section>
    </>
  );
}
