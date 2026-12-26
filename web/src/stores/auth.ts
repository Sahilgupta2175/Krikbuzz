import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '../types/api';

type AuthState = {
  token: string | null;
  user: User | null;
  /** false for someone who only signs in with MyAuth */
  hasPassword: boolean;
  setSession: (token: string, user: User, hasPassword?: boolean) => void;
  logout: () => void;
};

// The API's contract returns a bearer token in the JSON body, so it is kept in localStorage.
// That is exposed to script injection, which is why the site sends a strict Content-Security-Policy and
// never renders user text as HTML.
export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      hasPassword: true,
      setSession: (token, user, hasPassword = true) => set({ token, user, hasPassword }),
      logout: () => set({ token: null, user: null }),
    }),
    { name: 'krikbuzz.auth' },
  ),
);
