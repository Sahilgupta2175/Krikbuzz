import { create } from 'zustand';
import type { AskAnswer } from '../types/api';

const MAX_ENTRIES = 30; // this visit only: nothing is saved, and a long session cannot grow the page without limit

export type AskEntry = AskAnswer & { id: number; question: string };

type AskState = {
  matchId: string | null;
  /** Oldest to newest */
  entries: AskEntry[];
  reset: (matchId: string) => void;
  add: (question: string, answer: AskAnswer) => void;
};

let nextId = 1;

export const useAsk = create<AskState>((set) => ({
  matchId: null,
  entries: [],
  reset: (matchId) => set({ matchId, entries: [] }),
  add: (question, answer) =>
    set((s) => ({ entries: [...s.entries, { ...answer, id: nextId++, question }].slice(-MAX_ENTRIES) })),
}));
