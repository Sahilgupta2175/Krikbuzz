import { useSyncExternalStore } from 'react';

/** Only for what CSS cannot do: putting a part in another place of the page. Without matchMedia (tests) it is false. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      const media = window.matchMedia?.(query);
      media?.addEventListener('change', changed);
      return () => media?.removeEventListener('change', changed);
    },
    () => window.matchMedia?.(query).matches ?? false,
  );
}
