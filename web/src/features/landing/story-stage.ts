// The landing story: the ball turns, its stitches become the balls of the innings, it opens, and the row of stitches
// unrolls into a straight line. Scrolling plays it, in both directions.
import { plural } from '../../lib/words';
import { lessMovement } from '../../stores/settings';
import type { Ball } from '../../types/api';
import { LOOK, type Mark, type Scene } from '../ball/load';
import { uOf } from '../ball/seam';
import { starOf } from './star';

const PARTS = ['canvas', 'shape', 'slate', 'hero', 'card', 'stitches', 'unrolled', 'labels', 'spin'] as const;
type Parts = Record<(typeof PARTS)[number], HTMLElement>;

export const ramp = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** The shorter way round the ball */
const toward = (from: number, to: number, k: number) => from + (to - from - Math.round(to - from)) * k;

/** One mark for each legal ball. Runs that came without one are carried to the next. */
export function marksOf(balls: Ball[]): Mark[] {
  const out: Mark[] = [];
  let carried = 0;
  for (const b of balls) {
    if (!b.legal) carried += b.extras + b.runs_bat;
    else {
      out.push({ runs: b.runs_bat, wicket: b.wicket, extra: carried + b.extras, grow: 1 });
      carried = 0;
    }
  }
  return out;
}

/** Where on the ball the picture is taken, so that the 3D ball first lies as the picture did: its 0.6 radians, as a part of a turn */
const AS_PICTURE = -0.6 / (2 * Math.PI);
/**
 * The last picture: words, a gap and the card stand together in the middle of the window, so they can never meet.
 * `words` is how tall the text is there. In a low window the stitches get shorter; the names in the card need the rest.
 */
export function settle(w: number, h: number, words: number) {
  const wide = w >= 1024;
  const gap = wide ? 40 : 28;
  const unit = Math.max(6, Math.min(wide ? 24 : 11, (h - words - gap - 220 - 2 * 24) / 6));
  const tall = 6 * unit + 220;
  const top = (h - words - gap - tall) / 2;
  const card = top + words + gap;
  return { top, card, tall, unit, lineY: card + 6 * unit + 96 };
}

const px = (n: number) => `${n}px`;
const put = (el: HTMLElement, style: Record<string, string>) => Object.assign(el.style, style);

export class Story {
  private balls: Ball[] = [];
  private w = 0;
  private h = 0;
  private wide = false;
  private R = 0;
  private x0 = 0;
  private y0 = 0;
  private lineY = 0;
  private length = 0;
  private unit = 0;
  private p = -1; // progress, 0 to 1, smoothed
  private spun = 0; // turned by hand, or by a new ball
  private speed = 0;
  private shownAt: number | null = null;
  private turn = 0;
  private last = 0;
  private key = '';
  private frame = 0;
  private off: (() => void)[] = [];

  private el: Parts;

  /** `stage`: Hero's element, whose parts carry `data-part`. Its layout is already the one of step 1. */
  constructor(
    private scene: Scene,
    private stage: HTMLElement,
  ) {
    this.el = Object.fromEntries(PARTS.map((name) => [name, stage.querySelector(`[data-part="${name}"]`)])) as Parts;
    this.bind();
    this.size();
    const loop = (t: number) => {
      this.frame = requestAnimationFrame(loop);
      this.draw(t);
    };
    this.frame = requestAnimationFrame(loop);
  }

  /** Leaves the plain first screen behind, as if it had never been here */
  dispose() {
    cancelAnimationFrame(this.frame);
    this.off.forEach((f) => f());
    this.scene.dispose();
    for (const part of Object.values(this.el)) {
      part.removeAttribute('style');
      part.inert = false;
    }
    this.el.labels.replaceChildren();
  }

  /** The innings on the ball. A longer list than before means a ball was bowled: it turns a little. */
  set(balls: Ball[]) {
    const fresh = this.balls.length > 0 && balls.length > this.balls.length ? balls.at(-1) : undefined;
    if (fresh) this.spun += fresh.runs_bat === 6 ? 0.5 : fresh.runs_bat === 4 ? 0.34 : 0.08;
    this.balls = balls;
    this.scene.marks(marksOf(balls));
    this.key = '';
    this.label();
  }

  /** Colours come from the page, so a change of theme needs no list of its own */
  dress() {
    const at = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    this.scene.dress({ dark: '#8d253d', light: '#f6eddf', line: at('--accent'), gold: '#f0b73f', rope: at('--rope'), out: at('--out') });
    this.key = '';
  }

  size() {
    const [w, h] = [this.el.canvas.clientWidth, this.el.canvas.clientHeight];
    const wide = w >= 1024;
    const gutter = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--g'));
    const last = settle(w, h, this.el.unrolled.offsetHeight);
    Object.assign(this, { w, h, wide, unit: last.unit, lineY: last.lineY });
    this.R = wide ? Math.min(h * 0.32, w * 0.19) : Math.min(w * 0.34, h * 0.165);
    this.x0 = wide ? w * 0.615 : w * 0.56;
    this.y0 = wide ? h * 0.5 : h * 0.475;
    this.length = Math.min(w - 2 * gutter - (wide ? 60 : 8), 1240);
    this.scene.size(w, h);
    this.dress();
    put(this.el.slate, { top: px(last.card), height: px(last.tall) });
    put(this.el.unrolled, { top: px(last.top), left: px((w - this.length) / 2) }); // where the first stitch stands
    this.label();
  }

  private bind() {
    const { spin } = this.el;
    let from: [number, number, number] | null = null;
    const on = <K extends keyof HTMLElementEventMap>(name: K, f: (e: HTMLElementEventMap[K]) => void) => {
      spin.addEventListener(name, f);
      this.off.push(() => spin.removeEventListener(name, f));
    };
    on('pointerdown', (e) => {
      from = [e.clientX, e.clientY, e.timeStamp];
      this.speed = 0;
      if (e.pointerType === 'mouse') spin.setPointerCapture(e.pointerId);
    });
    on('pointermove', (e) => {
      if (!from) return;
      const along = Math.PI / 2 + this.turn;
      const by = -((e.clientX - from[0]) * Math.sin(along) + (e.clientY - from[1]) * Math.cos(along)) / (2 * Math.PI * this.R);
      this.spun += by;
      this.speed = (by / Math.max(8, e.timeStamp - from[2])) * 16;
      from = [e.clientX, e.clientY, e.timeStamp];
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) on(end, () => void (from = null));
    on('keydown', (e) => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      this.spun += by / 12;
    });
    const resized = new ResizeObserver(() => this.size());
    for (const el of [this.el.canvas, this.el.unrolled]) resized.observe(el); // the words wrap differently once the font is there
    const themed = new MutationObserver(() => this.dress());
    themed.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    this.off.push(
      () => resized.disconnect(),
      () => themed.disconnect(),
    );
  }

  private show(el: HTMLElement, k: number, lift = 12) {
    put(el, {
      opacity: String(k),
      visibility: k < 0.02 ? 'hidden' : '',
      transform: lessMovement() ? '' : `translateY(${(1 - k) * lift}px)`,
    });
    el.inert = k < 0.5;
  }

  private draw(t: number) {
    const { el, w, h, wide } = this;
    const room = this.stage.offsetHeight - h;
    const scrolled = window.scrollY - this.stage.offsetTop;
    if (document.hidden || room <= 0 || scrolled > room + h) return;
    const less = lessMovement();
    let p = Math.min(1, Math.max(0, scrolled / room));
    if (less) p = p < 0.35 ? 0 : 1; // only the first and the last picture
    const dt = Math.min(200, t - (this.last || t));
    this.last = t;
    this.p = this.p < 0 || less || Math.abs(this.p - p) < 0.0004 ? p : this.p + (p - this.p) * (1 - Math.exp(-dt / 80));
    p = this.p;

    const hero = 1 - ramp(0.02, 0.1, p);
    const stitches = ramp(0.16, 0.24, p) * (1 - ramp(0.4, 0.46, p));
    const open = ramp(0.44, 0.64, p);
    const flat = ramp(0.58, 0.8, p);
    this.show(el.hero, hero, -12);
    this.show(el.card, hero);
    this.show(el.stitches, stitches);
    this.show(el.unrolled, ramp(0.78, 0.86, p));
    this.show(el.labels, ramp(0.86, 0.94, p), 0);
    put(el.slate, { opacity: String(ramp(0.7, 0.82, p)), visibility: p < 0.7 ? 'hidden' : '' });
    const gone = ramp(0.02, 0.22, p);
    el.shape.style.transform = wide ? `translateX(${gone * (w - this.x0 + 20)}px)` : `translateY(${gone * (h - this.y0 + 10)}px)`;

    this.spun += this.speed;
    this.speed = Math.abs(this.speed) < 1e-5 ? 0 : this.speed * 0.95;
    const star = starOf(this.balls);
    const goal = star ? uOf(star.score.legal_balls - 1) : 0.4;
    const free = AS_PICTURE + this.spun;
    this.shownAt = this.shownAt === null ? free : this.shownAt + (free - this.shownAt) * (1 - Math.exp(-dt / 160));
    const centred = ramp(0.36, 0.5, p);
    const u = centred > 0.99 ? 0.5 : toward(toward(this.shownAt, goal, ramp(0.06, 0.2, p)), 0.5, centred);
    const straight = ramp(0.04, 0.24, p);
    this.turn = mix(LOOK.tilt, 0, straight);
    const R = this.R * (1 + (wide ? 0.12 : 0.1) * ramp(0.1, 0.24, p) * (1 - open));
    const middle = wide ? ramp(0.44, 0.66, p) : ramp(0.04, 0.2, p);
    const cx = mix(this.x0, w / 2, middle) + (wide ? ramp(0.06, 0.24, p) * (1 - middle) * w * 0.05 : 0);
    const cy = mix(mix(this.y0, h * (wide ? 0.52 : 0.56), straight), this.lineY, flat);

    const key = [p, u, R, cx, cy].map((n) => n.toFixed(4)).join();
    if (key !== this.key) {
      this.key = key;
      this.scene.draw({
        cx: cx - w / 2,
        cy: cy - h / 2,
        R,
        open,
        flat,
        data: ramp(0.18, 0.36, p),
        deco: 1 - open,
        u0: u,
        length: this.length,
        unit: this.unit,
        turn: this.turn,
        yaw: mix(LOOK.yaw, 0, straight),
        shadow: 1,
        hot: stitches > 0.02 && star ? { u: goal, k: stitches, width: 0.006 } : null,
      });
    }
    // The ball lies R behind the glass, so it is seen smaller and nearer the middle: the part to take hold of is what is seen
    const eye = h / 2 / Math.tan((13 * Math.PI) / 180);
    const near = eye / (eye + R);
    const r = (eye * R) / Math.sqrt((eye + R) ** 2 - R ** 2);
    put(el.spin, {
      width: px(r * 2),
      height: px(r * 2),
      left: px(w / 2 + (cx - w / 2) * near - r),
      top: px(h / 2 + (cy - h / 2) * near - r),
      display: p < 0.09 ? '' : 'none',
    });
  }

  /** Names stand at the marks themselves, so nobody has to learn a legend */
  private label() {
    const { w, h, wide, unit, lineY: y } = this;
    const legal = this.balls.filter((b) => b.legal);
    if (w === 0 || legal.length === 0) return;
    const x = (n: number) => Math.min(w - 60, Math.max(60, w / 2 + (uOf(n - 1) - 0.5) * this.length));
    const used: [number, boolean][] = [];
    const nodes: HTMLElement[] = [];
    const add = (n: number, name: string, note: string, up: boolean, runs: number) => {
      if (used.some(([at, side]) => side === up && Math.abs(at - x(n)) < (wide ? 120 : 72))) return false;
      used.push([x(n), up]);
      const el = Object.assign(document.createElement('div'), { className: `call ${up ? 'up' : 'dn'}` });
      const small = Object.assign(document.createElement('small'), { textContent: note });
      el.append(name, small);
      put(el, up ? { left: px(x(n)), bottom: px(h - y + 6 * unit + 34) } : { left: px(x(n)), top: px(y + 66) });
      el.style.setProperty('--leg', px(up ? Math.round((6 - runs) * unit + 16) : 26));
      nodes.push(el);
      return true;
    };
    const near = (test: (b: Ball) => boolean) =>
      legal
        .filter(test)
        .sort((a, b) => Math.abs(a.score.legal_balls - legal.length * 0.55) - Math.abs(b.score.legal_balls - legal.length * 0.55));
    const one = (test: (b: Ball) => boolean, ...rest: [string, string, boolean, number]) =>
      near(test).some((b) => add(b.score.legal_balls, ...rest));
    one((b) => b.runs_bat === 6, 'Six', 'the longest', true, 6);
    one((b) => b.wicket, 'Wicket', 'a red pin', true, 5.4);
    one((b) => b.runs_bat === 4, 'Four', 'gold too', true, 4);
    one((b) => b.runs_bat === 0 && b.extras === 0 && !b.wicket, 'Dot ball', 'no run', false, 0);
    if (legal.length < 108) add(Math.round((legal.length + 120) / 2), 'Still to come', plural(120 - legal.length, 'ball'), false, 0);
    for (const over of [1, 5, 10, 15, 20]) {
      const el = Object.assign(document.createElement('span'), {
        className: 'cap num soft label',
        textContent: over === 1 ? 'Over 1' : String(over),
      });
      put(
        el,
        over === 1
          ? { top: px(y + 12), left: px((w - this.length) / 2) }
          : { top: px(y + 12), left: px(w / 2 + ((over - 0.5) / 20 - 0.5) * this.length), translate: '-50% 0' },
      );
      nodes.push(el);
    }
    this.el.labels.replaceChildren(...nodes);
  }
}
