import { useMutation } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Banner, RetryButton } from '../../components/Banner';
import { BallMark, OverMarks } from '../../components/BallMark';
import { Composer } from '../../components/Composer';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { ApiError, apiPost } from '../../lib/api';
import { withMatch } from '../../lib/chat-lines';
import { formatWhen } from '../../lib/format';
import { oversOf, wholeInnings } from '../../lib/innings';
import { overParam, readChatOver, withOver, type OverRef } from '../../lib/over-ref';
import { useChatHistory } from '../../lib/queries';
import { loginUrl } from '../../lib/redirect';
import { overTally } from '../../lib/story';
import { useCooldown } from '../../lib/use-cooldown';
import { useAuth } from '../../stores/auth';
import { useChat } from '../../stores/chat';
import { useLiveMatch } from '../../stores/live-match';
import type { ChatMessage, MatchDetail } from '../../types/api';

const MAX = 280;
const NEAR_BOTTOM_PX = 48;

type Problem = { kind: 'warning' | 'error'; text: string };

function explain(err: unknown): Problem {
  if (!(err instanceof ApiError)) return { kind: 'error', text: 'Could not send your message. Check your connection and try again.' };
  switch (err.code) {
    case 'MESSAGE_BLOCKED':
      return { kind: 'error', text: 'Your message was blocked by moderation. Edit it and try again.' };
    case 'RATE_LIMITED':
      return { kind: 'warning', text: 'You are sending messages too fast.' };
    case 'VALIDATION_ERROR':
      return { kind: 'error', text: err.details[0]?.message ?? 'That message is not valid.' };
    case 'UNAUTHENTICATED':
      return { kind: 'warning', text: 'Your session ended. Log in again to chat.' };
    case 'MATCH_NOT_FOUND':
      return { kind: 'error', text: 'This match no longer exists.' };
    default:
      return { kind: 'error', text: err.message };
  }
}

/** "Over 19: 18 runs, 1 wicket". The figures come from the balls on this device, never from the message. */
function useOverLabel(match: MatchDetail) {
  const balls = useLiveMatch((s) => s.balls);
  return (ref: OverRef) => {
    const over = wholeInnings(balls).includes(ref.innings) ? oversOf(balls, ref.innings, match.overs_per_innings).find((o) => o.over === ref.over) : undefined;
    return { text: `Over ${ref.over + 1}${over ? `: ${overTally(over)}` : ''}`, balls: over?.balls };
  };
}

function Message({ message, mine, label }: { message: ChatMessage; mine: boolean; label: ReturnType<typeof useOverLabel> }) {
  const { ref, text } = readChatOver(message.text);
  const over = ref && label(ref);
  return (
    <li className={`msg fresh ${mine ? 'you' : ''}`}>
      <p className="flex items-baseline gap-2">
        <strong className="truncate">{message.user.name}</strong>
        {mine && <span className="sr-only">(you)</span>}
        <time dateTime={message.created_at} className="label soft num shrink-0">
          {formatWhen(Date.parse(message.created_at))}
        </time>
      </p>
      {over &&
        (over.balls ? (
          <Link to={`?over=${overParam(ref)}`} className="my-1 block">
            <b className="num block py-1 underline underline-offset-4">{over.text}</b>
            <OverMarks balls={over.balls} />
          </Link>
        ) : (
          <p className="soft">{over.text}</p>
        ))}
      {text && <p>{text}</p>}
    </li>
  );
}

export function ChatPanel({ match }: { match: MatchDetail }) {
  const matchId = match.id;
  const user = useAuth((s) => s.user);
  const messages = useChat((s) => s.messages);
  const draft = useChat((s) => s.draft);
  const about = useChat((s) => s.about);
  const { setDraft, attach } = useChat.getState();
  const label = useOverLabel(match);
  const balls = useLiveMatch((s) => s.balls);
  const history = useChatHistory(matchId);
  const { pathname, search } = useLocation();

  // Mix the loaded history with anything that arrived live while it loaded
  useEffect(() => {
    if (history.data) useChat.getState().merge(history.data);
  }, [history.data]);

  // ---- the message list: pinned to the bottom unless the fan scrolled up to read ----
  const listRef = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  const [seenId, setSeenId] = useState(0);
  const lastId = messages.at(-1)?.id ?? 0;
  useEffect(() => useChat.getState().markSeen(), [lastId]);
  const lastIsMine = messages.at(-1)?.user.id === user?.id;
  const unseen = away ? messages.filter((m) => m.id > seenId).length : 0;

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    if (atBottom) setAway(false);
    else if (!away) {
      setAway(true);
      setSeenId(lastId);
    }
  };
  const scrollToBottom = () => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    setAway(false);
  };
  // The list stays at the newest message, also when history arrives above it, unless the fan is reading older ones
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && !away) el.scrollTop = el.scrollHeight;
  }, [messages, away]);
  // Its size also changes without a new message: a keyboard opens, a wicket is put in between
  const empty = messages.length === 0;
  useEffect(() => {
    const el = listRef.current;
    if (!el || away || empty || typeof ResizeObserver === 'undefined') return;
    const sized = new ResizeObserver(() => {
      el.scrollTop = el.scrollHeight;
    });
    sized.observe(el);
    if (el.firstElementChild) sized.observe(el.firstElementChild);
    return () => sized.disconnect();
  }, [away, empty]);
  // Their own message always scrolls down, once: after it they can scroll up again
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && lastIsMine) el.scrollTop = el.scrollHeight;
  }, [lastId, lastIsMine]);

  // ---- the composer ----
  const [problem, setProblem] = useState<Problem | null>(null);
  const [wait, cooldown] = useCooldown();

  const send = useMutation({
    mutationFn: (text: string) => apiPost<{ message: ChatMessage }>(`/api/matches/${encodeURIComponent(matchId)}/chat`, { text }),
    onMutate: () => setProblem(null),
    onSuccess: ({ message }) => {
      useChat.getState().add(message); // the socket sends it too; the same id is only kept once
      setDraft('');
      attach(null);
    },
    onError: (err) => {
      setProblem(explain(err)); // the text stays in the box so a blocked message can be edited
      if (err instanceof ApiError && err.code === 'RATE_LIMITED') cooldown(err.retryAfter ?? 5);
    },
  });

  if (history.isError && messages.length === 0) {
    return (
      <Banner kind="error" action={<RetryButton onClick={() => void history.refetch()} />}>
        We couldn&apos;t load the chat.
      </Banner>
    );
  }

  return (
    <section aria-label="Fan chat" className="talk main">
      <h2 className="sr-only">Fan chat</h2>
      <div ref={listRef} onScroll={onScroll} role="log" aria-live="off" aria-label="Chat messages" tabIndex={0} className="-mx-(--g) min-h-0 flex-1 basis-0 overflow-y-auto px-(--g)">
        {messages.length > 0 ? (
          <ol className="chatlist">
            {withMatch(messages, balls, match.overs_per_innings).map((l) =>
              l.kind === 'message' ? (
                <Message key={l.id} message={l.message} mine={l.message.user.id === user?.id} label={label} />
              ) : (
                <li key={l.id} className="divider num">
                  {l.ball ? <BallMark ball={l.ball} /> : <span className="w-1.5" />}
                  {l.text}
                </li>
              ),
            )}
          </ol>
        ) : history.isPending ? (
          <Skeleton lines={4} label="Loading the chat" />
        ) : (
          <EmptyState title="No one has said a word yet." hint="Start with the last over." />
        )}
      </div>
      <div className="dock-low">
        {unseen > 0 && (
          <button type="button" onClick={scrollToBottom} className="btn solid absolute -top-14 left-1/2 -translate-x-1/2">
            New messages
          </button>
        )}
        {problem && (
          <div className="mb-2">
            <Banner kind={problem.kind}>{problem.text}</Banner>
          </div>
        )}
        {user ? (
          <>
            {about && (
              <p className="num mb-2 flex items-center justify-between gap-3 rounded-key bg-tint px-4">
                <span>
                  Sharing <strong>{label(about).text}</strong>
                </span>
                <button type="button" className="text" onClick={() => attach(null)}>
                  Remove
                </button>
              </p>
            )}
            <Composer
              id="chat-text"
              label="Message"
              placeholder={about ? 'What did you make of it?' : 'Say something about the match'}
              value={draft}
              onChange={setDraft}
              onSubmit={() => send.mutate(about ? withOver(about, draft) : draft)}
              max={about ? MAX - withOver(about, 'x').length + 1 : MAX}
              wait={wait}
              pending={send.isPending}
              action={{ idle: 'Send', busy: 'Sending', waiting: 'You can send again' }}
            />
          </>
        ) : (
          <Link to={loginUrl(pathname + search)} className="btn solid w-full">
            Log in to chat
          </Link>
        )}
      </div>
    </section>
  );
}
