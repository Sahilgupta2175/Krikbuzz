import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { useLiveMatch } from '../src/stores/live-match';

afterEach(() => {
  cleanup();
  useLiveMatch.getState().reset('', 0);
  vi.unstubAllGlobals();
});
