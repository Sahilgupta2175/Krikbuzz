import { useEffect } from 'react';

/** The browser tab says what the page says: on a match page that is the live score */
export function useTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} | Krikbuzz Live`;
  }, [title]);
}
