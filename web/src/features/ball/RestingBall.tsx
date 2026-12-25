import { useEffect, useRef, useState } from 'react';
import { useLiveMatch } from '../../stores/live-match';
import { lessMovement, useSettings } from '../../stores/settings';
import type { Ball } from '../../types/api';

const QUICK_MS = 700; // balls closer than this are a replay or the scorer's "bowl six": they only roll

/** How far one ball rolls it, in turns, and for how long */
export function rollOf(b: Ball, celebrate: boolean): { turns: number; ms: number; jump: boolean } {
  if (celebrate && !b.wicket && b.runs_bat === 6) return { turns: 2, ms: 1300, jump: true };
  if (celebrate && !b.wicket && b.runs_bat === 4) return { turns: 1.5, ms: 1100, jump: false };
  return { turns: 1 / 6, ms: 520, jump: false };
}

/** The ball in the score panel. It rolls on with every delivery and is the only thing that celebrates. Decorative. */
export function RestingBall() {
  const place = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const el = place.current;
    if (!el) return;
    let [left, at, frame, lastAt] = [false, 0.6, 0, 0];
    const undo: (() => void)[] = [];
    void import('./load')
      .then((m) => m.loadBall())
      .catch(() => null)
      .then((ball3d) => {
        if (!ball3d || left) return;
        // Made here and not in the markup: a canvas can be handed to a worker only once in its life
        const canvas = Object.assign(document.createElement('canvas'), { width: 480, height: 480 });
        el.append(canvas);
        const ball = ball3d.rest(canvas, { drawn: () => setDrawn(true), lost: () => setDrawn(false) });
        ball.roll(at);
        const stop = useLiveMatch.subscribe((s, before) => {
          const bowled = s.balls.at(-1);
          if (!bowled || s.lastSeq === before.lastSeq) return;
          const now = performance.now();
          const { turns, ms, jump } = rollOf(bowled, s.conn === 'live' && now - lastAt > QUICK_MS && useSettings.getState().celebrations);
          lastAt = now;
          const [from, to] = [at, at + turns * Math.PI * 2];
          cancelAnimationFrame(frame);
          if (document.hidden || lessMovement() || el.offsetParent === null) {
            at = to;
            return ball.roll(at);
          }
          const step = (t: number) => {
            const k = Math.min(1, Math.max(0, (t - now) / ms));
            at = from + (to - from) * (1 - (1 - k) ** 3);
            ball.roll(at);
            if (k < 1) frame = requestAnimationFrame(step);
          };
          frame = requestAnimationFrame(step);
          if (jump) el.animate([{ transform: 'none' }, { transform: 'translate(-9%, 5%) scale(1.3)', offset: 0.42, easing: 'cubic-bezier(.5,0,.6,1)' }, { transform: 'none' }], { duration: 1250, easing: 'cubic-bezier(.2,.7,.4,1)' });
        });
        undo.push(stop, ball.dispose, () => canvas.remove());
      });
    return () => {
      left = true;
      cancelAnimationFrame(frame);
      undo.forEach((f) => f());
    };
  }, []);

  return (
    <div ref={place} aria-hidden="true" className={`rest ${drawn ? 'drawn' : ''}`}>
      {!drawn && <img src="/ball.webp" alt="" />}
    </div>
  );
}
