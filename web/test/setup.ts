import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { useAuth } from '../src/stores/auth';
import { useLiveMatch } from '../src/stores/live-match';

// jsdom has no layout, so it does not implement scrolling the page
window.scrollTo = () => undefined;
// jsdom has the dialog element but not its methods
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
};

afterEach(() => {
  cleanup();
  useLiveMatch.getState().reset('', 0);
  useAuth.getState().logout();
  localStorage.clear();
  vi.unstubAllGlobals();
});
