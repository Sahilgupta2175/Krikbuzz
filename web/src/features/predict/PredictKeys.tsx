import { Icon } from '../../components/Icon';
import { moveFocus } from '../../components/Segments';
import { BUCKETS, bucketLabel } from '../../lib/buckets';
import { plural } from '../../lib/words';
import type { Bucket } from '../../types/api';
import type { NextOver } from './use-prediction';

export const closesIn = (n: number | null) => (n === null ? 'Opens the next innings' : n === 0 ? 'Closes with the next ball' : `Closes in ${plural(n, 'ball')}`);

/** `small`: the short version on Live and beside the other destinations */
export function PredictKeys({ next, small = false }: { next: NextOver; small?: boolean }) {
  const { over, locked, held, saving, seen, countOf, choose, undo, problem, guest } = next;
  const chosen = locked ?? held;
  const off = locked !== null || saving;
  const stop = chosen ?? (BUCKETS[0] as Bucket);
  if (small && locked) {
    return (
      <p role="status" className="h3 flex min-h-11 items-center gap-2">
        <Icon name="tick" size={20} /> Locked in: {bucketLabel(locked)}
      </p>
    );
  }
  return (
    <>
      {!(small && held) && (
        // Arrow keys only move; Space or Enter chooses. Anything else would lock a range while looking for one.
        <div role="radiogroup" tabIndex={-1} aria-label={`Runs in over ${over + 1}`} className={small ? 'trio num' : 'keys'} onKeyDown={(e) => moveFocus(e, () => {})}>
          {BUCKETS.map((b) => (
            <button key={b} type="button" role="radio" aria-checked={chosen === b} disabled={off} data-locked={off ? 1 : 0} tabIndex={b === stop ? 0 : -1} className={small ? '' : 'key'} onClick={() => choose(b)}>
              {small ? (
                <>
                  <b>{bucketLabel(b)}</b> <span className="label soft">runs</span>
                </>
              ) : (
                <>
                  <span className="range">{bucketLabel(b)}</span>{' '}
                  <span className="min-w-0">
                    {seen > 0 && (
                      <span aria-hidden="true" className="dots">
                        {Array.from({ length: countOf(b) }, (_, i) => (
                          <i key={i} />
                        ))}
                      </span>
                    )}
                    <span className="small soft block">{seen > 0 ? `${countOf(b)} of ${plural(seen, 'over')} so far` : 'runs'}</span>
                  </span>
                  <span className="tickbox">
                    <Icon name="tick" size={26} />
                  </span>
                </>
              )}
            </button>
          ))}
        </div>
      )}
      <div role="status" className={small ? '' : 'mt-4 empty:hidden'}>
        {held ? (
          <div className="held">
            <b>Locking in {bucketLabel(held)}</b>
            <button type="button" className="text" onClick={undo}>
              Undo
            </button>
          </div>
        ) : saving ? (
          <p className="soft min-h-11">Saving your prediction</p>
        ) : locked ? (
          <p className="h3 flex gap-2">
            <Icon name="tick" size={20} />
            <span>
              Locked in: {bucketLabel(locked)}. You get your points when over {over + 1} ends.
            </span>
          </p>
        ) : null}
      </div>
      {problem && (
        <p role="alert" className="mt-3 flex gap-2 text-err">
          <Icon name="alert" /> {problem}
        </p>
      )}
      {!small && guest && <p className="soft mt-4">Log in to predict. You come straight back here.</p>}
    </>
  );
}
