import { useMutation } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { Banner, RetryButton } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { ApiError, apiPost } from '../../lib/api';
import { useChatHistory } from '../../lib/queries';
import { loginUrl } from '../../lib/redirect';
import { useAuth } from '../../stores/auth';
import { useChat } from '../../stores/chat';
import type { ChatMessage } from '../../types/api';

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

export function ChatPanel({ matchId }: { matchId: string }) {
  const user = useAuth((s) => s.user);
  const messages = useChat((s) => s.messages);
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
  // A new message scrolls the list down, unless the fan is reading older ones (their own message always does)
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && (!away || lastIsMine)) el.scrollTop = el.scrollHeight;
  }, [lastId, lastIsMine, away]);

  // ---- the composer ----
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

  const send = useMutation({
    mutationFn: (body: string) => apiPost<{ message: ChatMessage }>(`/api/matches/${encodeURIComponent(matchId)}/chat`, { text: body }),
    onMutate: () => setProblem(null),
    onSuccess: ({ message }) => {
      useChat.getState().add(message); // the socket sends it too; the same id is only kept once
      setText('');
    },
    onError: (err) => {
      setProblem(explain(err)); // the text stays in the box so a blocked message can be edited
      if (err instanceof ApiError && err.code === 'RATE_LIMITED') {
        setUntil(Date.now() + (err.retryAfter ?? 5) * 1000);
        setNow(Date.now());
      }
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim() && wait === 0 && !send.isPending) send.mutate(text);
  };

  if (history.isError && messages.length === 0) {
    return (
      <Banner kind="error" action={<RetryButton onClick={() => void history.refetch()} />}>
        We couldn&apos;t load the chat.
      </Banner>
    );
  }

  return (
    <section aria-label="Fan chat" className="space-y-3">
      <div className="relative">
        <div
          ref={listRef}
          onScroll={onScroll}
          role="log"
          aria-live="off"
          aria-label="Chat messages"
          tabIndex={0}
          className="h-[45vh] min-h-64 overflow-y-auto rounded-md border border-border-subtle bg-surface-1"
        >
          {messages.length === 0 ? (
            history.isPending ? (
              <div aria-busy="true" aria-label="Loading the chat" className="space-y-3 p-4">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <div className="p-4">
                <EmptyState title="No chat yet" hint="Say hi 👋" />
              </div>
            )
          ) : (
            <ol className="space-y-3 p-4">
              {messages.map((m) => (
                <li key={m.id}>
                  <p className="text-sm font-medium text-secondary">
                    {m.user.name}
                    {m.user.id === user?.id && <span className="ml-1 text-accent">(you)</span>}
                  </p>
                  <p className="break-words text-primary">{m.text}</p>
                </li>
              ))}
            </ol>
          )}
        </div>
        {unseen > 0 && (
          <button
            type="button"
            onClick={scrollToBottom}
            className="absolute bottom-3 left-1/2 min-h-11 -translate-x-1/2 rounded-full bg-accent px-4 text-sm font-medium text-on-accent shadow-lg hover:bg-accent-hover"
          >
            New messages ↓
          </button>
        )}
      </div>

      {problem && <Banner kind={problem.kind}>{problem.text}</Banner>}

      {user ? (
        <form onSubmit={onSubmit} className="space-y-1">
          <label htmlFor="chat-text" className="sr-only">
            Message
          </label>
          <div className="flex gap-2">
            <input
              id="chat-text"
              value={text}
              maxLength={MAX}
              autoComplete="off"
              placeholder="Say something about the match"
              onChange={(e) => setText(e.target.value)}
              aria-describedby="chat-count"
              className="min-h-11 min-w-0 flex-1 rounded-sm border border-border-control bg-surface-2 px-3 text-base text-primary placeholder:text-muted"
            />
            <button
              type="submit"
              disabled={!text.trim() || wait > 0 || send.isPending}
              className="tabular min-h-11 shrink-0 rounded-sm bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-60"
            >
              {wait > 0 ? `Wait ${wait}s` : send.isPending ? 'Sending…' : 'Send'}
            </button>
          </div>
          <p id="chat-count" className={`tabular text-right text-xs ${text.length >= MAX - 20 ? 'text-warning' : 'text-secondary'}`}>
            {text.length}/{MAX}
          </p>
          <p role="status" aria-live="polite" className="sr-only">
            {wait > 0 ? `Slow down. You can send again in ${wait} seconds.` : ''}
          </p>
        </form>
      ) : (
        <p className="rounded-md border border-border-subtle bg-surface-1 px-4 py-3 text-secondary">
          <Link to={loginUrl(pathname + search)} className="font-medium text-accent underline">
            Log in to chat
          </Link>
        </p>
      )}
    </section>
  );
}
