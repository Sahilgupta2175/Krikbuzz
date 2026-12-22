import { AiMark } from '../../components/AiMark';
import type { MatchDetail } from '../../types/api';

// The recap of the most recent finished innings that has one. It is written when the innings ends, so it can
// lag the last ball by a moment, and the page re-reads the match when the server announces it.
export function InningsReport({ match }: { match: MatchDetail }) {
  const latest = match.innings.findLast((i) => i.status === 'completed' && i.summary);
  const summary = latest?.summary;
  if (!latest || !summary) return null;

  return (
    <section aria-label="Innings summary">
      <h2 className="headline text-[22px] sm:text-[25px]">
        Innings report
        {summary.source === 'llm' && <AiMark />}
      </h2>
      <p className="mt-1 text-sm text-quiet tabular-nums">
        {latest.batting_team} {`${latest.runs}/${latest.wickets}`}
        {latest.result && !summary.text.includes(latest.result) && `. ${latest.result}`}
      </p>
      <p className="mt-3 font-display text-lg leading-snug">{summary.text}</p>
      <ul className="mt-3 border-t border-rule">
        {summary.highlights.map((h) => (
          <li key={h} className="border-b border-rule py-2 text-[15px]">
            {h}
          </li>
        ))}
      </ul>
    </section>
  );
}
