import type { MatchDetail } from '../../types/api';

// The recap of the most recent finished innings that has one. It is written when the innings ends, so it can
// lag the last ball by a moment, and the page re-reads the match when the server announces it.
export function SummaryCard({ match }: { match: MatchDetail }) {
  const latest = [...match.innings].reverse().find((i) => i.status === 'completed' && i.summary);
  const summary = latest?.summary;
  if (!latest || !summary) return null;

  return (
    <section aria-label="Innings summary" className="space-y-2 rounded-md border border-border-subtle bg-surface-1 px-4 py-3">
      <h2 className="flex items-center gap-2 text-sm font-medium text-secondary">
        Innings summary · {latest.batting_team} {latest.runs}/{latest.wickets}
        {summary.source === 'llm' && (
          <>
            <span className="sr-only"> (AI-written)</span>
            <span aria-hidden="true" className="rounded-sm border border-border-control px-1 text-xs text-muted">
              AI
            </span>
          </>
        )}
      </h2>
      <p className="text-primary">{summary.text}</p>
      <ul className="list-disc space-y-1 pl-5 text-sm text-secondary">
        {summary.highlights.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
    </section>
  );
}
