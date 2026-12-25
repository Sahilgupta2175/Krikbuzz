import { useEffect, useState } from 'react';

const WAIT_MS = 200; // data that comes sooner is not worth a flash of grey
const SLOW_MS = 5000;

/** Grey bars in the shape of the text to come. `label` says to a screen reader what is loading. */
export function Skeleton({ lines = 3, label, className = '' }: { lines?: number; label?: string; className?: string }) {
  const [shown, setShown] = useState<'no' | 'yes' | 'slow'>('no');
  useEffect(() => {
    const timers = [setTimeout(() => setShown('yes'), WAIT_MS), setTimeout(() => setShown('slow'), SLOW_MS)];
    return () => timers.forEach(clearTimeout);
  }, []);
  return (
    <div role="group" aria-busy="true" aria-label={label ?? 'Loading'} className={`grid gap-3 py-3 ${shown === 'no' ? 'invisible' : ''} ${className}`}>
      <span aria-hidden="true" className="holes">
        <i />
        <i />
        <i />
      </span>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} aria-hidden="true" className="bone" style={{ width: `${[92, 78, 85, 64][i % 4]}%` }} />
      ))}
      {shown === 'slow' && <p className="soft">Still loading. Your connection is slow.</p>}
    </div>
  );
}
