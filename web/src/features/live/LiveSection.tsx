import type { ReactNode } from 'react';
import { Skeleton } from '../../components/Skeleton';
import type { OverRef } from '../../lib/over-ref';
import { useLiveMatch } from '../../stores/live-match';
import type { MatchDetail } from '../../types/api';
import { Crease, ThisOver } from './Crease';
import { Feed } from './Feed';
import { InningsReport } from './InningsReport';
import { RunsEachOver } from './RunsEachOver';
import type { Current } from './use-current';
import type { OverHistory } from './use-over-history';

type Props = {
  match: MatchDetail;
  current: Current;
  history: OverHistory | null;
  /** The next prediction, between the chart and the feed when there is no room beside them */
  predict?: ReactNode;
  onAsk?: (ref: OverRef) => void;
  onShare?: (ref: OverRef) => void;
  onOpen: (ref: OverRef) => void;
};

const REPORT_FOR_OVERS = 3;

// Live, under the score panel. The saved scorecard uses it too, without the parts that need the server.
export function LiveSection({ match, current, history, predict, onAsk, onShare, onOpen }: Props) {
  const waiting = useLiveMatch((s) => !s.ready && s.balls.length === 0);
  const early = (current.score?.legal_balls ?? 0) <= REPORT_FOR_OVERS * 6;
  return (
    <>
      {match.status !== 'completed' && current.overs.length > 0 && (
        <div className="card">
          <ThisOver current={current} />
          <div className="lg:hidden">
            <div className="rule" />
            <Crease current={current} />
          </div>
        </div>
      )}
      {/* As tall as what replaces them, so nothing jumps when the balls arrive */}
      {waiting && (
        <>
          <Skeleton lines={3} label="Loading this over" className="card min-h-[183px] content-start lg:min-h-[74px]" />
          <Skeleton lines={5} label="Loading the overs" className="card min-h-[369px] content-start lg:min-h-[420px]" />
        </>
      )}
      {history && <RunsEachOver match={match} history={history} onAsk={onAsk} onShare={onShare} />}
      {predict}
      {(early || match.status === 'completed') && <InningsReport match={match} />}
      <Feed current={current} reviewing={history && !history.following ? history.over : undefined} onOpen={onOpen} />
    </>
  );
}
