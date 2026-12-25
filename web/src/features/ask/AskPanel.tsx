import { useMutation } from '@tanstack/react-query';
import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Banner } from '../../components/Banner';
import { Composer } from '../../components/Composer';
import { DeliveryStrip } from '../../components/Delivery';
import { ApiError, apiPost } from '../../lib/api';
import { inningsInMatch } from '../../lib/format';
import { overParam, type OverRef } from '../../lib/over-ref';
import { headline, overTally } from '../../lib/story';
import { ordinal } from '../../lib/words';
import { useCooldown } from '../../lib/use-cooldown';
import { useSpeech } from '../../lib/use-speech';
import { useAsk, type AskEntry } from '../../stores/ask';
import type { AskAnswer, MatchDetail } from '../../types/api';
import { useOverHistory } from '../live/use-over-history';

const MAX = 300;

// Label on the button, and the full question that is sent
type Suggestion = { label: string; question: string };
const ABOUT_MATCH: Suggestion[] = [
  { label: 'Run rate?', question: "What's the run rate?" },
  { label: 'Top scorer?', question: 'Who is the top scorer?' },
  { label: 'Best bowler?', question: 'Who is the best bowler?' },
  { label: 'Last wicket?', question: 'What was the last wicket?' },
  { label: 'Extras?', question: 'How many extras so far?' },
];
const ABOUT_OVER: Suggestion[] = [
  { label: 'What happened?', question: 'What happened in this over?' },
  { label: 'Who scored?', question: 'Who scored the runs?' },
  { label: 'Any wickets?', question: 'Were there any wickets?' },
  { label: 'Boundaries?', question: 'How many fours and sixes?' },
  { label: 'Who bowled it?', question: 'Who bowled this over?' },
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
    case 'OVER_NOT_FOUND':
      return { kind: 'warning', text: 'That over is no longer kept. Ask about the whole match instead.' };
    default:
      return { kind: 'error', text: 'Ask is busy. Try again in a moment.' };
  }
}

const scopeOf = (about: OverRef | undefined) => (about ? `About over ${about.over + 1}` : 'About the whole match');

function Question({ text, about }: { text: string; about?: OverRef }) {
  return (
    <>
      <p className="text-[13px] text-quiet">
        <span>You asked</span>, {scopeOf(about).toLowerCase()}
      </p>
      <p className="headline mt-0.5 text-xl break-words italic">{text}</p>
    </>
  );
}

function Entry({ entry }: { entry: AskEntry }) {
  return (
    <li className="animate-fade border-b border-rule py-4 first:pt-0">
      <Question text={entry.question} about={entry.about} />
      {entry.refused ? (
        // Not an error: the match data simply does not contain this
        <div className="mt-2 border-l-4 border-rule pl-3">
          <p className="text-[13px] font-bold text-quiet">Not in this match&apos;s data</p>
          <p>{entry.answer}</p>
        </div>
      ) : (
        <>
          <p className="mt-2 max-w-prose break-words">{entry.answer}</p>
          {entry.facts_used.length > 0 && (
            <div className="mt-3 text-[13px]">
              <p className="text-quiet">Facts used</p>
              <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1 tabular-nums">
                {entry.facts_used.map((f) => (
                  <li key={f.key}>
                    <span className="text-quiet">{f.label}</span> <strong>{f.value}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-1 flex flex-wrap items-center gap-x-5 text-[13px] text-quiet tabular-nums">
            {entry.as_of_seq > 0 && <span>As of ball {entry.as_of_seq}</span>}
            {entry.about && (
              <Link to={`?over=${overParam(entry.about)}`} replace className="link tap text-ink">
                See over {entry.about.over + 1}
              </Link>
            )}
          </p>
        </>
      )}
    </li>
  );
}

export function AskPanel({ match }: { match: MatchDetail }) {
  const entries = useAsk((s) => s.entries);
  const history = useOverHistory(match);
  const chosen = history && !history.following ? history.over : null; // the over being reviewed, if there is one
  const [wholeMatch, setWholeMatch] = useState(false);
  const about: OverRef | undefined = chosen && !wholeMatch ? { innings: chosen.innings, over: chosen.over } : undefined;

  const [text, setText] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [wait, cooldown] = useCooldown();
  // Fills the box and never sends: a question that was misheard can be corrected first
  const speech = useSpeech((heard) => setText(heard.slice(0, MAX)));

  const ask = useMutation({
    mutationFn: (q: { question: string; over?: OverRef }) => apiPost<AskAnswer>(`/api/matches/${encodeURIComponent(match.id)}/ask`, q),
    onMutate: () => setProblem(null),
    onSuccess: (answer, q) => {
      useAsk.getState().add(q.question, answer, q.over);
      setText('');
    },
    onError: (err) => {
      setProblem(explain(err)); // the question stays in the box
      if (err instanceof ApiError && err.code === 'RATE_LIMITED') cooldown(err.retryAfter ?? 30);
    },
  });
  const busy = ask.isPending || wait > 0;
  const send = (question: string) => {
    speech.cancel(); // late words must not land in the box for the next question
    ask.mutate({ question: question.trim(), over: about });
  };

  // New answers scroll into view
  const listRef = useRef<HTMLDivElement>(null);
  const count = entries.length;
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, ask.isPending]);

  return (
    <section aria-label="Ask the match" className="grid gap-x-14 gap-y-6 pt-6 pb-10 desk:grid-cols-[1.25fr_1fr]">
      <div>
        <h2 className="headline text-[26px] tab:text-[33px]">Ask about {chosen && !wholeMatch ? `over ${chosen.over + 1}` : 'this match'}</h2>
        <p className="mt-1 text-quiet">Answers come only from the recorded balls. If it isn&apos;t recorded, the answer says so.</p>

        {chosen && (
          <div role="group" aria-label="What to ask about" className="mt-3 flex flex-wrap gap-x-6">
            {[false, true].map((whole) => (
              <button
                key={String(whole)}
                type="button"
                aria-pressed={wholeMatch === whole}
                onClick={() => setWholeMatch(whole)}
                className={`tap text-sm ${wholeMatch === whole ? 'font-bold text-red underline decoration-2 underline-offset-[6px]' : 'text-quiet hover:text-ink'}`}
              >
                {whole ? 'The whole match' : `Over ${chosen.over + 1}, ${ordinal(match.is_demo ? inningsInMatch(chosen.innings) : chosen.innings)} innings`}
              </button>
            ))}
          </div>
        )}

        <div ref={listRef} role="log" aria-label="Questions and answers" tabIndex={0} className={`mt-3 max-h-[46vh] overflow-y-auto border-t border-rule pt-4 ${count === 0 && !ask.isPending ? 'sr-only' : ''}`}>
          <ol>
            {entries.map((e) => (
              <Entry key={e.id} entry={e} />
            ))}
            {ask.isPending && (
              <li aria-busy="true" className="py-4">
                <Question text={ask.variables.question} about={ask.variables.over} />
                <p className="mt-2 animate-wait text-quiet">Checking the match data…</p>
              </li>
            )}
          </ol>
        </div>

        <ul aria-label="Suggested questions" className="mt-4 flex flex-wrap gap-2">
          {(about ? ABOUT_OVER : ABOUT_MATCH).map((s) => (
            <li key={s.label}>
              <button type="button" disabled={busy} onClick={() => send(s.question)} className="btn btn-line px-3.5 text-sm font-normal">
                {s.label}
              </button>
            </li>
          ))}
        </ul>
        {problem && (
          <div className="mt-4">
            <Banner kind={problem.kind}>{problem.text}</Banner>
          </div>
        )}
        <div className="mt-4">
          <Composer
            id="ask-text"
            label="Your question"
            placeholder={about ? `Ask about over ${about.over + 1}` : 'Ask about this match'}
            value={text}
            onChange={setText}
            onSubmit={() => send(text)}
            max={MAX}
            wait={wait}
            pending={ask.isPending}
            action={{ idle: 'Ask', busy: 'Asking…', waiting: 'You can ask again' }}
            voice={speech}
          />
        </div>
      </div>

      {history && (
        <aside aria-label={`Over ${history.over.over + 1} at a glance`} className="desk:pt-14">
          <p className="kicker text-red">
            Over {history.over.over + 1}, {overTally(history.over)}
          </p>
          <p className="headline mt-1.5 mb-4 text-2xl italic">{headline(history.over)}</p>
          <DeliveryStrip balls={history.over.balls} toCome={history.over.complete ? 0 : 6 - history.over.balls.filter((b) => b.legal).length} />
          <Link to={`?over=${overParam(history.over)}`} replace className="link tap mt-1 text-sm">
            Open the over chart
          </Link>
        </aside>
      )}
    </section>
  );
}
