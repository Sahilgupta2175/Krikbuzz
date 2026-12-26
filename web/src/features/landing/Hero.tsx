import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMedia } from '../../lib/use-media';
import type { Ball } from '../../types/api';
import { starOf } from './star';
import type { Story } from './story-stage';

const WORD: Record<number, string> = { 6: 'a six', 4: 'a four' };

const LOWEST = 560; // below this the first screen is a plain column, see landing.css

/**
 * The first screen, and the story it turns into while the page scrolls. Without 3D, in a very low window, or once the fan
 * has already scrolled on, it is one plain screen and the story is not there. Both have the same layout: nothing jumps.
 */
export function Hero({ balls, actions, card }: { balls: Ball[]; actions: ReactNode; card: ReactNode }) {
  const wide = useMedia('(width >= 1024px)'); // on a phone the buttons stand at the bottom, under the thumb
  const root = useRef<HTMLDivElement>(null);
  const [story, setStory] = useState<Story | null>(null);
  const [drawn, setDrawn] = useState(false);
  const ready = balls.length > 0;

  useEffect(() => {
    const stage = root.current;
    if (!ready || !stage || window.innerHeight < LOWEST) return;
    let [left, stop] = [false, () => {}];
    void Promise.all([import('../ball/load').then((m) => m.loadBall()), import('./story-stage')])
      .then(([ball3d, code]) => {
        if (!ball3d || left) return;
        const canvas = document.createElement('canvas'); // made here: it can be handed to a worker only once in its life
        const scene = ball3d.mount(canvas, {
          mounted: () => {
            if (left || window.scrollY > 20) return stop();
            stage.querySelector('[data-part="canvas"]')?.append(canvas);
            const made = new code.Story(scene, stage);
            stop = () => {
              made.dispose();
              canvas.remove();
              setStory(null);
              setDrawn(false);
            };
            setStory(made);
          },
          drawn: () => setDrawn(true),
          lost: () => stop(),
        });
        stop = () => scene.dispose();
      })
      .catch(() => {}); // the code could not be loaded: the plain screen stays
    return () => {
      left = true;
      stop();
    };
  }, [ready]);
  useEffect(() => story?.set(balls), [story, balls]);

  const star = starOf(balls);
  return (
    <div ref={root} className={`stage ${story ? 'on' : ''} ${drawn ? 'drawn' : ''}`.trim()}>
      <div className="pin">
        <div data-part="shape" className="shape" />
        <div data-part="slate" className="slate" />
        <div data-part="canvas" className="canvas" aria-hidden="true" />
        <section data-part="hero" className="hero" aria-labelledby="hero-title">
          <h1 id="hero-title">Follow every ball. Call the next over.</h1>
          <p>Live cricket scores, ball by ball, with a question to answer before every over.</p>
          {wide && <div className="mt-6">{actions}</div>}
        </section>
        <img src="/ball.webp" alt="" className="hero-ball" />
        <div data-part="card" className="hero-card">
          <div className="card">
            {card}
            {!wide && actions}
          </div>
        </div>
        <div data-part="stitches" className="cap told">
          <h2 className="h1">Every stitch is one ball.</h2>
          {star && (
            <p className="soft mt-3">
              Short for a single, long for a big hit. The bright one is over {star.over + 1}, ball {star.ball_in_over}: {star.batter} hits {WORD[star.runs_bat] ?? star.runs_bat}.
            </p>
          )}
        </div>
        <div data-part="unrolled" className="cap told last">
          <h2 className="h1">Unrolled, it is the whole innings.</h2>
          <p className="soft mt-3">Read it from left to right, like a sentence. A long stitch is a big hit. A flat stretch is good bowling.</p>
        </div>
        <div data-part="labels" aria-hidden="true" className="cap labels" />
        {/* Only for pleasure: everything it shows is also in words. So it has no value to read out. */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
        <div data-part="spin" role="img" tabIndex={story ? 0 : -1} aria-label="A cricket ball. The arrow keys turn it." className="spin" />
      </div>
    </div>
  );
}
