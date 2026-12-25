import { useEffect, type RefObject } from 'react';
import { inningsOver } from '../../lib/innings';
import { useLiveMatch } from '../../stores/live-match';
import { lessMovement, useSettings } from '../../stores/settings';

const HOLD_MS = 2100;
const at = (deg: number) => ({ transform: `perspective(1600px) rotateX(${deg}deg)` });

/** Edge on, change, and round again */
export function turn(panel: HTMLElement, change: () => void) {
  if (lessMovement() || !panel.animate) return change();
  void panel
    .animate([at(0), at(-90)], { duration: 240, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' })
    .finished.then((out) => {
      change();
      out.cancel();
      panel.animate([at(90), at(0)], { duration: 420, easing: 'cubic-bezier(.15,.8,.25,1)' });
    })
    .catch(() => {}); // the page was left, or a newer turn took over
}

/** The score panel turns over for the two things that change everything: a wicket and a new innings */
export function usePanelTurn(panel: RefObject<HTMLElement | null>, oversPerInnings: number) {
  useEffect(() => {
    let back: ReturnType<typeof setTimeout> | undefined;
    const stop = useLiveMatch.subscribe((s, before) => {
      const [ball, last, el] = [s.balls.at(-1), before.balls.at(-1), panel.current];
      if (!ball || !last || !el || ball.seq !== last.seq + 1 || s.conn !== 'live' || document.hidden || !useSettings.getState().celebrations) return;
      if (ball.innings !== last.innings) turn(el, () => {});
      if (!ball.wicket || inningsOver(ball.score, oversPerInnings)) return;
      clearTimeout(back);
      if (lessMovement()) return;
      turn(el, () => el.classList.add('dark'));
      back = setTimeout(() => turn(el, () => el.classList.remove('dark')), HOLD_MS);
    });
    return () => {
      stop();
      clearTimeout(back);
    };
  }, [panel, oversPerInnings]);
}
