import { Skeleton } from '../../components/Skeleton';
import type { OverRef } from '../../lib/over-ref';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';
import { Comparison } from '../scorecard/Comparison';
import { AtTheCrease } from './AtTheCrease';
import { Feed } from './Feed';
import { InningsReport } from './InningsReport';
import { OverByOver } from './OverByOver';
import type { Current } from './use-current';
import { useOverHistory } from './use-over-history';

type Props = { match: MatchDetail; current: Current; onAsk?: (ref: OverRef) => void; onShare?: (ref: OverRef) => void };

// Everything below the green strip on the Live section. The saved scorecard uses it too, without the two actions.
export function LiveSection({ match, current, onAsk, onShare }: Props) {
  const history = useOverHistory(match);
  const waiting = useLiveMatch((s) => !s.ready && s.balls.length === 0);

  return (
    <>
      {match.status !== 'completed' && <AtTheCrease current={current} />}
      {history && <OverByOver history={history} oversPerInnings={match.overs_per_innings} onAsk={onAsk} onShare={onShare} />}
      {waiting && <Skeleton className="mt-7 h-[180px] w-full" />}
      <div className="grid gap-x-8 gap-y-10 border-t border-rule pt-6 pb-10 desk:grid-cols-[1.25fr_1fr] desk:gap-x-14">
        <Feed reviewing={history && !history.following ? history.over : undefined} />
        <div className="space-y-10">
          <Comparison current={current} oversPerInnings={match.overs_per_innings} />
          <InningsReport match={match} />
        </div>
      </div>
    </>
  );
}
