import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '../types/api';

type AuthState = {
  token: string | null;
  user: User | null;
  setSession: (token: string, user: User) => void;
  logout: () => void;
};

// The API's contract returns a bearer token in the JSON body, so it is kept in localStorage.
// That is exposed to script injection, which is why the site sends a strict Content-Security-Policy and
// never renders user text as HTML (docs/07 section 2.1).
export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setSession: (token, user) => set({ token, user }),
      logout: () => set({ token: null, user: null }),
    }),
    { name: 'krikbuzz.auth' },
  ),
);
