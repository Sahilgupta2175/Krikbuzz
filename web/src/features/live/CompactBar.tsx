import { STATE_WORDS } from '../../components/ConnectionStatus';
import { equation, progress } from '../../lib/chase';
import { useLiveMatch } from '../../stores/live-match';
import type { Current } from './use-current';

/** The score on every other destination, and on Live once the panel has scrolled away. One press leads back to it. */
export function CompactBar({ current, shown, onOpen }: { current: Current; shown: boolean; onOpen: () => void }) {
  const conn = useLiveMatch((s) => s.conn);
  const { score, situation, batting, paused } = current;
  const { share } = progress(situation, null);
  return (
    <button type="button" className={`compact ${shown ? '' : 'away'}`} onClick={onOpen}>
      <span className="num flex h-14 items-center justify-between gap-3">
        <span className="h2 whitespace-nowrap">
          {score ? `${score.runs}/${score.wickets}` : 'No score yet'} {score && <span className="soft text-base font-normal tracking-normal">{score.overs}</span>}
        </span>
        <span className="truncate font-semibold">{conn !== 'live' ? STATE_WORDS[conn] : paused ? 'Paused' : score?.target ? equation(situation).replace(/ balls?$/, '') : batting}</span>
      </span>
      <span className="sr-only">. Back to Live</span>
      <span className="thread">
        <i style={{ width: `${share * 100}%` }} />
      </span>
    </button>
  );
}
