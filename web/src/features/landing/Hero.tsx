import type { ReactNode } from 'react';
import { useMedia } from '../../lib/use-media';

/** The first screen. The last step turns it into the story of the stitches; without 3D it stays exactly like this. */
export function Hero({ actions, card }: { actions: ReactNode; card: ReactNode }) {
  const wide = useMedia('(width >= 1024px)'); // on a phone the buttons stand at the bottom, under the thumb
  return (
    <div className="stage">
      <div className="pin">
        <section className="hero" aria-labelledby="hero-title">
          <h1 id="hero-title">Follow every ball. Call the next over.</h1>
          <p>Live cricket scores, ball by ball, with a question to answer before every over.</p>
          {wide && <div className="mt-6">{actions}</div>}
        </section>
        <img src="/ball.webp" alt="" className="hero-ball" />
        <div className="hero-card">
          <div className="card">
            {card}
            {!wide && actions}
          </div>
        </div>
      </div>
    </div>
  );
}
