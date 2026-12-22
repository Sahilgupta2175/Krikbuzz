import { create } from 'zustand';
import type { OverRef } from '../lib/over-ref';
import type { AskAnswer } from '../types/api';

const MAX_ENTRIES = 30; // this visit only: nothing is saved, and a long session cannot grow the page without limit

/** `about` is the over the question was limited to. Without it, the whole match was asked. */
export type AskEntry = AskAnswer & { id: number; question: string; about?: OverRef };

type AskState = {
  matchId: string | null;
  /** Oldest to newest */
  entries: AskEntry[];
  reset: (matchId: string) => void;
  add: (question: string, answer: AskAnswer, about?: OverRef) => void;
};

let nextId = 1;

export const useAsk = create<AskState>((set) => ({
  matchId: null,
  entries: [],
  reset: (matchId) => set({ matchId, entries: [] }),
  add: (question, answer, about) =>
    set((s) => ({ entries: [...s.entries, { ...answer, id: nextId++, question, about }].slice(-MAX_ENTRIES) })),
}));
