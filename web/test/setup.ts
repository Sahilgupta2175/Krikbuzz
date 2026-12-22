import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { useAuth } from '../src/stores/auth';
import { useLiveMatch } from '../src/stores/live-match';

afterEach(() => {
  cleanup();
  useLiveMatch.getState().reset('', 0);
  useAuth.getState().logout();
  localStorage.clear();
  vi.unstubAllGlobals();
});
