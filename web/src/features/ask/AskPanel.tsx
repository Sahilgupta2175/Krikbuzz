import { useMutation } from '@tanstack/react-query';
import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Banner } from '../../components/Banner';
import { Composer } from '../../components/Composer';
import { Segments } from '../../components/Segments';
import { ApiError, apiPost } from '../../lib/api';
import { oversText } from '../../lib/innings';
import { overParam, type OverRef } from '../../lib/over-ref';
import { useCooldown } from '../../lib/use-cooldown';
import { useSpeech } from '../../lib/use-speech';
import { useAsk, type AskEntry } from '../../stores/ask';
import { useLiveMatch } from '../../stores/live-match';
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

function Entry({ entry, legal, onAgain }: { entry: AskEntry; legal: number | undefined; onAgain?: () => void }) {
  return (
    <li className="card fresh">
      <p className="soft break-words">
        <span className="sr-only">You asked: </span>
        {entry.question}
        {entry.about && <span>, over {entry.about.over + 1}</span>}
      </p>
      <p className="h2 mt-0.5 break-words">{entry.answer}</p>
      {entry.facts_used.length > 0 && (
        <dl aria-label="Facts used" className="facts num mt-2">
          {entry.facts_used.map((f) => (
            <div key={f.key}>
              <dt className="soft">{f.label}</dt>
              <dd>
                <b>{f.value}</b>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {!entry.refused && (
        <p className="small soft num mt-1.5 flex flex-wrap items-center gap-x-4">
          From the recorded balls{legal !== undefined && `, after ${oversText(legal)} overs`}.
          {entry.about && (
            <Link to={`?over=${overParam(entry.about)}`} className="text">
              See over {entry.about.over + 1}
            </Link>
          )}
          {onAgain && (
            <button type="button" className="text" onClick={onAgain}>
              Ask again
            </button>
          )}
        </p>
      )}
    </li>
  );
}

const STALE = 10; // balls after which an answer about the whole match is worth asking again

export function AskPanel({ match }: { match: MatchDetail }) {
  const entries = useAsk((s) => s.entries);
  const balls = useLiveMatch((s) => s.balls);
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

  const over = about ? `over ${about.over + 1}` : 'this match';
  return (
    <section aria-label="Ask the match" className="talk main">
      <h2 className="h1">Ask about {over}</h2>
      <p className="soft mt-1">Answers come only from the recorded balls. If it isn&apos;t recorded, the answer says so.</p>
      {chosen && (
        <div className="mt-3">
          <Segments
            label="What to ask about"
            options={[
              { id: 'match', label: 'This match' },
              { id: 'over', label: `Over ${chosen.over + 1}` },
            ]}
            value={wholeMatch ? 'match' : 'over'}
            onChange={(id) => setWholeMatch(id === 'match')}
          />
        </div>
      )}
      <div ref={listRef} role="log" aria-label="Questions and answers" tabIndex={0} className="mt-4 min-h-0 flex-1 basis-0 overflow-y-auto p-0.5">
        <ol className="stack">
          {entries.map((e) => (
            <Entry
              key={e.id}
              entry={e}
              legal={balls.find((b) => b.seq === e.as_of_seq)?.score.legal_balls}
              onAgain={!busy && !e.about && e.as_of_seq > 0 && (balls.at(-1)?.seq ?? 0) - e.as_of_seq >= STALE ? () => send(e.question) : undefined}
            />
          ))}
          {ask.isPending && (
            <li aria-busy="true" className="card">
              <p className="soft break-words">{ask.variables.question}</p>
              <p className="soft mt-2 flex items-center gap-3">
                <span aria-hidden="true" className="holes">
                  <i />
                  <i />
                  <i />
                </span>
                Checking the match data
              </p>
            </li>
          )}
        </ol>
      </div>
      <div className="dock-low">
        {problem && (
          <div className="mb-2">
            <Banner kind={problem.kind}>{problem.text}</Banner>
          </div>
        )}
        <ul aria-label="Suggested questions" className="chips mb-2">
          {(about ? ABOUT_OVER : ABOUT_MATCH).map((s) => (
            <li key={s.label} className="contents">
              <button type="button" disabled={busy} onClick={() => send(s.question)} className="btn">
                {s.label}
              </button>
            </li>
          ))}
        </ul>
        <Composer
          id="ask-text"
          label="Your question"
          placeholder={`Ask about ${over}`}
          value={text}
          onChange={setText}
          onSubmit={() => send(text)}
          max={MAX}
          wait={wait}
          pending={ask.isPending}
          action={{ idle: 'Ask', busy: 'Asking', waiting: 'You can ask again' }}
          voice={speech}
        />
      </div>
    </section>
  );
}
