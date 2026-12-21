import type { MatchSummary } from '../types/api';

const LABEL = { live: 'LIVE', scheduled: 'UPCOMING', completed: 'FINISHED' } as const;

// Dark text on the red pill: white on this red fails contrast (docs/03 section 3.3)
export function LiveBadge({ status }: { status: MatchSummary['status'] }) {
  const live = status === 'live';
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide ${live ? 'bg-live text-on-accent' : 'bg-surface-3 text-secondary'}`}
    >
      {LABEL[status]}
    </span>
  );
}
