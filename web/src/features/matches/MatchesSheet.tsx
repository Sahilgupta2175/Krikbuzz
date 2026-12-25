import { RetryButton } from '../../components/Banner';
import { Sheet } from '../../components/Sheet';
import { Skeleton } from '../../components/Skeleton';
import { useMatches } from '../../lib/queries';
import { MatchList } from './MatchList';

export function MatchesSheet({ current, onClose }: { current: string; onClose: () => void }) {
  const { data, isPending, isError, refetch } = useMatches();
  return (
    <Sheet title="Matches" onClose={onClose}>
      <div className="mt-2">
        {isPending && <Skeleton lines={3} label="Loading matches" />}
        {isError && !data && (
          <p role="alert" className="flex flex-wrap items-center justify-between gap-3">
            We couldn&apos;t load the matches. <RetryButton onClick={() => void refetch()} />
          </p>
        )}
        {data && <MatchList matches={data} current={current} />}
      </div>
    </Sheet>
  );
}
