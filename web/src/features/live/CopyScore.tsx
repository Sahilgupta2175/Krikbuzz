import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { copyText } from '../../lib/situation';
import type { Current } from './use-current';

const DONE_MS = 2000;

/** Copies the match as it stands now, whatever over the reader is looking at */
export function CopyScore({ current, matchId }: { current: Current; matchId: string }) {
  const [copied, setCopied] = useState(false);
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
    <>
      <button type="button" className="btn bare round" aria-label="Copy score" title="Copy score" onClick={() => void copy()}>
        <Icon name={copied ? 'tick' : 'copy'} />
      </button>
      <span role="status" className="sr-only">
        {copied ? 'Score copied' : ''}
      </span>
      {byHand && (
        <Sheet title="Copy this text" onClose={() => setByHand(null)}>
          <label htmlFor="copy-by-hand" className="mt-2 block">
            Your browser blocked copying. Copy this line:
          </label>
          <input id="copy-by-hand" ref={field} readOnly value={byHand} className="input mt-2" />
        </Sheet>
      )}
    </>
  );
}
