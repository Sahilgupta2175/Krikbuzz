import { useSyncExternalStore } from 'react';

const subscribe = (notify: () => void) => {
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
};

/** The browser's own idea of "have a network". It can say yes on a dead connection, so failed requests still count too. */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
