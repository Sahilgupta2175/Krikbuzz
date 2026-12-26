import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { scoreLine } from '../../lib/situation';
import type { Current } from './use-current';

const DONE_MS = 2000;

/** On a phone the device's own share menu. With a mouse the clipboard: for one line of text a menu is a detour. */
const shareMenu = () => 'share' in navigator && (window.matchMedia?.('(pointer: coarse)').matches ?? false);

/** Shares the match as it stands now, whatever over the reader is looking at */
export function ShareScore({ current, matchId }: { current: Current; matchId: string }) {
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

  const share = async () => {
    const text = scoreLine(current.situation, current.first);
    const url = `${window.location.origin}/match/${matchId}`;
    if (shareMenu()) {
      try {
        return await navigator.share({ text, url });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return; // the fan closed the menu again
      }
    }
    const line = `${text} ${url}`;
    try {
      await navigator.clipboard.writeText(line);
      setByHand(null);
      setCopied(true);
    } catch {
      setByHand(line);
    }
  };

  return (
    <>
      <button type="button" className="share" aria-label={copied ? 'Copied' : 'Share score'} onClick={() => void share()}>
        <Icon name={copied ? 'tick' : 'share'} size={18} />
        {copied ? 'Copied' : 'Share'}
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
