import { useEffect, useRef, useState } from 'react';
import { copyText } from '../../lib/situation';
import { useAuth } from '../../stores/auth';
import type { Current } from './use-current';

const DONE_MS = 1800;

/** Copies the match as it stands now, whatever over the reader is looking at */
export function CopyScore({ current, matchId }: { current: Current; matchId: string }) {
  const [copied, setCopied] = useState(false);
  const admin = useAuth((s) => s.user?.role === 'admin'); // one more link in the masthead, so on a phone only the icon fits
  const [byHand, setByHand] = useState<string | null>(null); // the browser refused: offer the text to select
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), DONE_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  useEffect(() => {
    if (byHand) field.current?.select();
  }, [byHand]);

  const copy = async () => {
    const text = copyText(current.situation, current.first, `${window.location.origin}/match/${matchId}`);
    try {
      await navigator.clipboard.writeText(text);
      setByHand(null);
      setCopied(true);
    } catch {
      setByHand(text);
    }
  };

  return (
    <div className="relative">
      <button type="button" onClick={() => void copy()} className="tap gap-1.5 text-[13px] font-bold hover:underline tab:gap-2 tab:text-sm">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[17px]" fill="none" stroke="currentColor" strokeWidth="1.9">
          {copied ? (
            <path d="m4 12.5 5.5 5.5L20 6.5" />
          ) : (
            <>
              <rect x="8" y="8" width="13" height="13" rx="2" />
              <path d="M16 5V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h1" />
            </>
          )}
        </svg>
        {/* Both labels share one box, so the button never changes width */}
        <span aria-live="polite" className={`grid whitespace-nowrap ${admin ? 'max-tab:sr-only' : 'max-sm:sr-only'}`}>
          <span aria-hidden="true" className="invisible col-start-1 row-start-1">
            Copy score
          </span>
          <span className="col-start-1 row-start-1 text-left">{copied ? 'Copied!' : 'Copy score'}</span>
        </span>
      </button>
      {byHand && (
        <div className="absolute top-full right-0 z-30 w-72 border border-ink bg-paper p-3">
          <label htmlFor="copy-by-hand" className="text-sm">
            Your browser blocked copying. Copy this line:
          </label>
          <input id="copy-by-hand" ref={field} readOnly value={byHand} className="field mt-2" />
          <button type="button" className="link tap text-sm" onClick={() => setByHand(null)}>
            Close
          </button>
        </div>
      )}
    </div>
  );
}
