import { create } from 'zustand';
import type { OverRef } from '../lib/over-ref';
import type { ChatMessage } from '../types/api';

const MAX_MESSAGES = 200; // a busy match never grows the page's memory without limit

type ChatState = {
  matchId: string | null;
  /** Oldest to newest. Ids only grow, so id order is time order. */
  messages: ChatMessage[];
  /** Id of the last message that was there while Chat was open. Anything after it is new to the fan. */
  seenId: number;
  /** What the fan is writing. Kept here so looking at another section does not lose it. */
  draft: string;
  /** The over the message is about, if they chose to share one */
  about: OverRef | null;
  reset: (matchId: string) => void;
  /** Adds a message from the live socket or from a send. A message already known (same id) is ignored. */
  add: (message: ChatMessage) => void;
  /** Adds the history loaded over REST, mixing it with anything that arrived live meanwhile */
  merge: (messages: ChatMessage[]) => void;
  markSeen: () => void;
  setDraft: (draft: string) => void;
  attach: (about: OverRef | null) => void;
};

function combine(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const known = new Set(current.map((m) => m.id));
  const fresh = incoming.filter((m) => !known.has(m.id));
  if (fresh.length === 0) return current;
  const all = [...current, ...fresh].sort((a, b) => a.id - b.id);
  return all.length > MAX_MESSAGES ? all.slice(-MAX_MESSAGES) : all;
}

export const useChat = create<ChatState>((set) => ({
  matchId: null,
  messages: [],
  seenId: 0,
  draft: '',
  about: null,
  reset: (matchId) => set({ matchId, messages: [], seenId: 0, draft: '', about: null }),
  add: (message) => set((s) => (s.matchId !== null && message.match_id !== s.matchId ? s : { messages: combine(s.messages, [message]) })),
  merge: (messages) => set((s) => ({ messages: combine(s.messages, messages) })),
  markSeen: () => set((s) => ({ seenId: s.messages.at(-1)?.id ?? s.seenId })),
  setDraft: (draft) => set({ draft }),
  attach: (about) => set({ about }),
}));
