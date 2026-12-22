import { useMutation } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { ApiError, apiPost } from '../../lib/api';
import { useAsk, type AskEntry } from '../../stores/ask';
import type { AskAnswer } from '../../types/api';

const MAX = 300;

// Label on the chip, and the full question that is sent
const SUGGESTIONS: { label: string; question: string }[] = [
  { label: 'Run rate?', question: "What's the run rate?" },
  { label: 'Top scorer?', question: 'Who is the top scorer?' },
  { label: 'Last over?', question: 'What happened in the last over?' },
  { label: 'Wickets?', question: 'How many wickets have fallen?' },
  { label: 'Extras?', question: 'How many extras so far?' },
];

type Problem = { kind: 'warning' | 'error'; text: string };

function explain(err: unknown): Problem {
  if (!(err instanceof ApiError)) return { kind: 'error', text: 'Could not reach the server. Check your connection and try again.' };
  switch (err.code) {
    case 'RATE_LIMITED':
      return { kind: 'warning', text: 'You are asking too fast. Log in for a higher limit, or wait a moment.' };
    case 'VALIDATION_ERROR':
      return { kind: 'error', text: err.details[0]?.message ?? 'That question is not valid.' };
    case 'MATCH_NOT_FOUND':
      return { kind: 'error', text: 'This match no longer exists.' };
    default:
      return { kind: 'error', text: 'Ask is busy. Try again in a moment.' };
  }
}

function Entry({ entry }: { entry: AskEntry }) {
  return (
    <li className="space-y-2">
      <p className="text-sm font-medium text-secondary">You asked</p>
      <p className="break-words text-primary">{entry.question}</p>
      {entry.refused ? (
        // Not an error: the match data simply does not contain this, so the card is neutral
        <div className="rounded-md border border-dashed border-border-control bg-surface-2 p-3">
          <p className="text-sm font-medium text-secondary">Not in this match&apos;s data</p>
          <p className="text-primary">{entry.answer}</p>
        </div>
      ) : (
        <div className="space-y-2 rounded-md border border-border-subtle bg-surface-2 p-3">
          <p className="text-sm font-medium text-accent">Answer</p>
          <p className="break-words text-primary">{entry.answer}</p>
          {entry.facts_used.length > 0 && (
            <div>
              <p className="text-xs text-secondary">Facts used</p>
              <ul className="mt-1 flex flex-wrap gap-2">
                {entry.facts_used.map((f) => (
                  <li key={f.key} className="tabular rounded-full border border-border-control bg-surface-1 px-3 py-1 text-sm text-primary">
                    <span className="text-secondary">{f.label}</span> {f.value}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {entry.as_of_seq > 0 && <p className="tabular text-xs text-secondary">As of ball {entry.as_of_seq}</p>}
        </div>
      )}
    </li>
  );
}

export function AskPanel({ matchId }: { matchId: string }) {
  const entries = useAsk((s) => s.entries);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [until, setUntil] = useState(0); // end of a rate-limit cooldown
  const [now, setNow] = useState(() => Date.now());
  const wait = Math.max(0, Math.ceil((until - now) / 1000));

  useEffect(() => {
    if (until <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [until]);

  const ask = useMutation({
    mutationFn: (question: string) => apiPost<AskAnswer>(`/api/matches/${encodeURIComponent(matchId)}/ask`, { question }),
    onMutate: () => setProblem(null),
    onSuccess: (answer, question) => {
      useAsk.getState().add(question, answer);
      setText('');
    },
    onError: (err) => {
      setProblem(explain(err)); // the question stays in the box
      if (err instanceof ApiError && err.code === 'RATE_LIMITED') {
        setUntil(Date.now() + (err.retryAfter ?? 30) * 1000);
        setNow(Date.now());
      }
    },
  });
  const busy = ask.isPending || wait > 0;

  const submit = (question: string) => {
    const q = question.trim();
    if (q && !busy) ask.mutate(q);
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(text);
  };

  // New answers scroll into view
  const listRef = useRef<HTMLDivElement>(null);
  const count = entries.length;
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, ask.isPending]);

  return (
    <section aria-label="Ask the match" className="space-y-3">
      <div ref={listRef} role="log" aria-label="Questions and answers" tabIndex={0} className="h-[40vh] min-h-64 overflow-y-auto rounded-md border border-border-subtle bg-surface-1 p-4">
        {entries.length === 0 && !ask.isPending ? (
          <EmptyState title="Ask about this match" hint="Answers come only from this match's recorded balls. Try a suggestion below." />
        ) : (
          <ol className="space-y-5">
            {entries.map((e) => (
              <Entry key={e.id} entry={e} />
            ))}
            {ask.isPending && (
              <li aria-busy="true" className="space-y-2">
                <p className="text-sm font-medium text-secondary">You asked</p>
                <p className="break-words text-primary">{ask.variables}</p>
                <p className="text-secondary">Checking the match data…</p>
              </li>
            )}
          </ol>
        )}
      </div>

      {problem && <Banner kind={problem.kind}>{problem.text}</Banner>}

      <ul aria-label="Suggested questions" className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <li key={s.label}>
            <button
              type="button"
              disabled={busy}
              onClick={() => submit(s.question)}
              className="min-h-11 rounded-full border border-border-control bg-surface-2 px-4 text-sm text-primary hover:bg-surface-3 disabled:opacity-60"
            >
              {s.label}
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={onSubmit} className="space-y-1">
        <label htmlFor="ask-text" className="sr-only">
          Your question
        </label>
        <div className="flex gap-2">
          <input
            id="ask-text"
            value={text}
            maxLength={MAX}
            autoComplete="off"
            placeholder="Ask about this match"
            onChange={(e) => setText(e.target.value)}
            aria-describedby="ask-count"
            className="min-h-11 min-w-0 flex-1 rounded-sm border border-border-control bg-surface-2 px-3 text-base text-primary placeholder:text-muted"
          />
          <button
            type="submit"
            disabled={!text.trim() || busy}
            className="tabular min-h-11 shrink-0 rounded-sm bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-60"
          >
            {wait > 0 ? `Wait ${wait}s` : ask.isPending ? 'Asking…' : 'Ask'}
          </button>
        </div>
        <p id="ask-count" className={`tabular text-right text-xs ${text.length >= MAX - 20 ? 'text-warning' : 'text-secondary'}`}>
          {text.length}/{MAX}
        </p>
        <p role="status" aria-live="polite" className="sr-only">
          {wait > 0 ? `Slow down. You can ask again in ${wait} seconds.` : ''}
        </p>
      </form>
    </section>
  );
}
