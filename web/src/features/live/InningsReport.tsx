import { AiMark } from '../../components/AiMark';
import { shortTeam } from '../../lib/words';
import type { MatchDetail } from '../../types/api';

// The recap of a finished innings: the latest one that has it, or the one asked for. It is written when the innings
// ends, so it can lag the last ball by a moment, and the page reads the match again when the server announces it.
export function InningsReport({ match, innings }: { match: MatchDetail; innings?: number }) {
  const item = match.innings.findLast((i) => i.status === 'completed' && i.summary && (innings === undefined || i.number === innings));
  const summary = item?.summary;
  if (!item || !summary) return null;
  return (
    <section aria-label="Innings summary" className="card">
      <h2 className="h2 num">
        {shortTeam(item.batting_team)} finish on {`${item.runs}/${item.wickets}`}
      </h2>
      {item.result && !summary.text.includes(item.result) && <p className="soft">{item.result}</p>}
      <p className="mt-1.5">
        {summary.text}
        {summary.source === 'llm' && <AiMark />}
      </p>
      <ul className="lines mt-2">
        {summary.highlights.map((h) => (
          <li key={h} className="py-2">
            {h}
          </li>
        ))}
      </ul>
    </section>
  );
}
