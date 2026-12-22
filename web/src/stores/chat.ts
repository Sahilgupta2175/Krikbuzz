import { create } from 'zustand';
import type { ChatMessage } from '../types/api';

const MAX_MESSAGES = 200; // a busy match never grows the page's memory without limit

type ChatState = {
  matchId: string | null;
  /** Oldest to newest. Ids only grow, so id order is time order. */
  messages: ChatMessage[];
  reset: (matchId: string) => void;
  /** Adds a message from the live socket or from a send. A message already known (same id) is ignored. */
  add: (message: ChatMessage) => void;
  /** Adds the history loaded over REST, mixing it with anything that arrived live meanwhile */
  merge: (messages: ChatMessage[]) => void;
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
  reset: (matchId) => set({ matchId, messages: [] }),
  add: (message) => set((s) => (s.matchId !== null && message.match_id !== s.matchId ? s : { messages: combine(s.messages, [message]) })),
  merge: (messages) => set((s) => ({ messages: combine(s.messages, messages) })),
}));
