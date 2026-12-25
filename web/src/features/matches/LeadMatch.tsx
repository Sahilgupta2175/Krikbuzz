import { Link } from 'react-router';
import { Stadium } from '../../components/Stadium';
import { inningsInMatch, matchNumber } from '../../lib/format';
import { inningsOver } from '../../lib/innings';
import { ordinal, shortTeam } from '../../lib/words';
import type { MatchSummary } from '../../types/api';
import { noteOf } from './MatchRow';

// Everything a fan can do in the match besides watching it, one tap from the front page
const SECTIONS: { tab: string; title: string; text: string }[] = [
  { tab: 'predict', title: 'Predict', text: 'Call the runs in the next over.' },
  { tab: 'ask', title: 'Ask', text: 'Get answers from the recorded balls.' },
  { tab: 'chat', title: 'Chat', text: 'Talk it over with other fans.' },
  { tab: 'board', title: 'Board', text: 'See who reads the game best.' },
];

// The cover of the programme: one fixture, one factual sentence, one way in
export function LeadMatch({ match, paused = false }: { match: MatchSummary; paused?: boolean }) {
  const s = match.score;
  const against = s && (s.batting_team === match.team_a ? match.team_b : match.team_a);
  const live = match.status === 'live';
  // In a chase the equation is the story. Before that it would only repeat the score line below.
  const batFirst = s && against && s.target === null && !inningsOver(s, match.overs_per_innings);
  const innings = s && `${ordinal(match.is_demo ? inningsInMatch(s.innings) : s.innings)} innings`;
  return (
    <article>
      <div className="relative isolate overflow-hidden border-b border-rule tab:grid tab:grid-cols-[1.08fr_1fr] tab:items-center">
        <div className="pt-6 pb-40 sm:pb-44 tab:py-10">
          <p className="kicker flex items-center gap-2">
            {live && (
              <>
                <span className={`flex items-center gap-1.5 ${paused ? 'text-quiet' : 'text-red'}`}>
                  <span aria-hidden="true" className={`size-2 rounded-full ${paused ? 'border-2 border-current' : 'bg-current'}`} /> {paused ? 'Paused' : 'Live'}
                </span>
                <span aria-hidden="true" className="mx-1 h-[13px] border-l border-rule" />
              </>
            )}
            <span>{[match.is_demo && s ? `Match ${matchNumber(s.innings)}` : match.format, innings].filter(Boolean).join(' / ')}</span>
          </p>
          <h3 className="headline mt-3 text-[clamp(31px,8.6vw,44px)] leading-[1.06] tab:text-[clamp(38px,4.6vw,60px)]">
            {!s ? `${match.team_a} v ${match.team_b}` : batFirst ? `${shortTeam(s.batting_team)} bat first against ${shortTeam(against)}.` : noteOf(match)}
          </h3>
          <p className="mt-4 text-quiet tabular-nums tab:text-lg">
            {s ? (
              <>
                {s.batting_team} <strong className="text-ink">{`${s.runs}/${s.wickets}`}</strong> ({s.overs}) v {against}
              </>
            ) : (
              noteOf(match)
            )}
          </p>
          <Link to={`/match/${match.id}`} className="btn mt-6">
            Open match
          </Link>
        </div>
        <div className="absolute inset-x-0 bottom-0 -z-10 h-44 tab:relative tab:z-0 tab:h-full tab:min-h-80 tab:self-stretch">
          <Stadium team={match.team_a} className="absolute inset-0 size-full" />
        </div>
      </div>
      {live && (
        <ul className="grid grid-cols-2 desk:grid-cols-4">
          {SECTIONS.map((x) => (
            <li key={x.tab} className="border-b border-rule even:border-l even:pl-4 desk:not-first:border-l desk:not-first:pl-5">
              <Link to={`/match/${match.id}?tab=${x.tab}`} className="group block h-full py-4 pr-3">
                <span className="link group-hover:decoration-2">{x.title}</span>
                <span className="mt-0.5 block text-sm text-quiet">{x.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
