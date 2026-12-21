import { useCallback, useEffect, useState } from 'react';
import { apiGet } from './api';

export type HealthState = 'checking' | 'up' | 'down';

// Calls the contract endpoint GET /api/health -> { "status": "ok" }
export function useApiHealth() {
  const [state, setState] = useState<HealthState>('checking');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    apiGet<{ status: string }>('/api/health', controller.signal)
      .then((body) => setState(body.status === 'ok' ? 'up' : 'down'))
      .catch(() => {
        if (!controller.signal.aborted) setState('down');
      });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setState('checking');
    setAttempt((n) => n + 1);
  }, []);

  return { state, retry };
}
