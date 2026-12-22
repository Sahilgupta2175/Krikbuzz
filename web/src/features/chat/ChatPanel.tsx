import { useMutation } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Banner, RetryButton } from '../../components/Banner';
import { Composer } from '../../components/Composer';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { ApiError, apiPost } from '../../lib/api';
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
import { Feed } from '../live/Feed';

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
    return { text: `Over ${ref.over + 1}${over ? `: ${overTally(over)}` : ''}`, open: over !== undefined };
  };
}

function Message({ message, mine, label }: { message: ChatMessage; mine: boolean; label: ReturnType<typeof useOverLabel> }) {
  const { ref, text } = readChatOver(message.text);
  const over = ref && label(ref);
  return (
    <li className={`border-l-[3px] pl-3 ${mine ? 'border-ink' : 'border-rule'}`}>
      <p className="flex items-baseline gap-2 text-sm">
        <strong className="truncate">{message.user.name}</strong>
        {mine && <span className="text-quiet">(you)</span>}
        <time dateTime={message.created_at} className="shrink-0 text-xs text-quiet tabular-nums">
          {formatWhen(Date.parse(message.created_at))}
        </time>
      </p>
      {over &&
        (over.open ? (
          <Link to={`?over=${overParam(ref)}`} replace className="link tap text-sm tabular-nums">
            {over.text}
          </Link>
        ) : (
          <p className="text-sm text-quiet">{over.text}</p>
        ))}
      {text && <p className="break-words">{text}</p>}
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
      <div className="pt-6">
        <Banner kind="error" action={<RetryButton onClick={() => void history.refetch()} />}>
          We couldn&apos;t load the chat.
        </Banner>
      </div>
    );
  }

  return (
    <div className="grid gap-x-14 gap-y-6 pt-6 pb-10 desk:grid-cols-[1.25fr_1fr]">
      <section aria-label="Fan chat">
        <h2 className="headline text-[26px] tab:text-[33px]">Fan chat</h2>
        <div className="relative mt-3 border-y border-rule">
          <div ref={listRef} onScroll={onScroll} role="log" aria-live="off" aria-label="Chat messages" tabIndex={0} className="h-[42vh] min-h-56 overflow-y-auto py-4">
            {messages.length > 0 ? (
              <ol className="space-y-4">
                {messages.map((m) => (
                  <Message key={m.id} message={m} mine={m.user.id === user?.id} label={label} />
                ))}
              </ol>
            ) : history.isPending ? (
              <div role="group" aria-busy="true" aria-label="Loading the chat" className="space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <EmptyState title="No one has said a word yet." hint="Start with the last over." />
            )}
          </div>
          {unseen > 0 && (
            <button type="button" onClick={scrollToBottom} className="btn absolute bottom-3 left-1/2 -translate-x-1/2 text-sm">
              New messages ↓
            </button>
          )}
        </div>

        {problem && (
          <div className="mt-3">
            <Banner kind={problem.kind}>{problem.text}</Banner>
          </div>
        )}

        {user ? (
          <div className="mt-3">
            {about && (
              <p className="flex items-center justify-between gap-3 bg-sage px-3 text-sm tabular-nums">
                <span>
                  Sharing <strong>{label(about).text}</strong>
                </span>
                <button type="button" className="link tap" onClick={() => attach(null)}>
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
              action={{ idle: 'Send', busy: 'Sending…', waiting: 'You can send again' }}
            />
          </div>
        ) : (
          <p className="mt-2">
            <Link to={loginUrl(pathname + search)} className="link tap">
              Log in to chat
            </Link>
          </p>
        )}
      </section>
      <div className="hidden desk:block">
        <Feed />
      </div>
    </div>
  );
}
