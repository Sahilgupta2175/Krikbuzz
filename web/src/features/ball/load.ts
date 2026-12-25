// The 3D ball comes last, when the page is idle, and only to devices that can afford it. Until then, and instead, a picture.
// It is built and drawn in a worker: that takes up to a second, and the page does not wait for it.
import font from '@fontsource-variable/anek-latin/files/anek-latin-latin-wdth-normal.woff2?url';

/** The two leathers are a real object: the same in light and dark. The pose is the one of public/ball.webp. */
export const LOOK = { dark: '#8d253d', light: '#f6eddf', tilt: 1.25, yaw: -0.32 };
const SLOW_MS = 50;
const PATIENCE_MS = 20_000;

export type Colours = { dark: string; light: string; line: string; gold: string; rope: string; out: string };
export type Mark = { runs: number; wicket: boolean; extra: number; grow: number };
export type Pose = {
  /** Centre in CSS px, from the middle of the canvas */
  cx: number;
  cy: number;
  R: number;
  open: number;
  flat: number;
  data: number;
  deco: number;
  u0: number;
  length: number;
  unit: number;
  turn: number;
  yaw: number;
  shadow: number;
  hot: { u: number; k: number; width: number } | null;
};
export type Scene = { size(w: number, h: number): void; dress(c: Colours): void; marks(list: Mark[]): void; draw(pose: Pose): void; dispose(): void };
type Answer = { is: 'ready'; ms: number } | { is: 'mounted' | 'drawn'; id: number } | { is: 'lost' };
/** `drawn`: it is on the canvas and may replace the picture. `lost`: the device took 3D away, show the picture again. */
type Listener = { mounted?: () => void; drawn: () => void; lost: () => void };

/** What the page can ask of the ball */
export type Ball3D = {
  rest(canvas: HTMLCanvasElement, on: Listener): { roll(to: number): void; dispose(): void };
  mount(canvas: HTMLCanvasElement, on: Listener): Scene;
};

type Net = { saveData?: boolean; effectiveType?: string };
const affordable = () => {
  const net = (navigator as Navigator & { connection?: Net }).connection;
  return 'Worker' in window && typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype && !net?.saveData && !net?.effectiveType?.includes('2g');
};

function connect(worker: Worker): Ball3D {
  const on = new Map<number, Listener>();
  let ids = 0;
  worker.onmessage = ({ data }: MessageEvent<Answer>) => {
    if (data.is === 'mounted') on.get(data.id)?.mounted?.();
    if (data.is === 'drawn') on.get(data.id)?.drawn();
    if (data.is === 'lost') on.forEach((x) => x.lost());
  };
  const start = (command: 'rest' | 'mount', target: HTMLCanvasElement, listener: Listener) => {
    const id = ++ids;
    on.set(id, listener);
    const canvas = target.transferControlToOffscreen();
    worker.postMessage({ do: command, id, canvas, look: LOOK, dpr: window.devicePixelRatio || 1 }, [canvas]);
    return { id, dispose: () => (on.delete(id), worker.postMessage({ do: 'gone', id })) };
  };
  return {
    rest(canvas, listener) {
      const { id, dispose } = start('rest', canvas, listener);
      return { dispose, roll: (roll) => worker.postMessage({ do: 'roll', id, roll }) };
    },
    mount(canvas, listener) {
      const { id, dispose } = start('mount', canvas, listener);
      const tell = (call: string, value: unknown) => worker.postMessage({ do: 'scene', id, call, value });
      return { dispose, size: (w, h) => tell('size', [w, h]), dress: (c) => tell('dress', [c]), marks: (list) => tell('marks', [list]), draw: (pose) => tell('draw', pose) };
    },
  };
}

let loading: Promise<Ball3D | null> | undefined;

/** null: no 3D here. Asked once for the life of the page. */
export function loadBall(): Promise<Ball3D | null> {
  loading ??= (async () => {
    if (!affordable()) return null;
    await new Promise<void>((go) => ('requestIdleCallback' in window ? requestIdleCallback(() => go(), { timeout: 4000 }) : setTimeout(go, 1500)));
    const worker = new Worker(new URL('./ball-worker.js', import.meta.url), { type: 'module' });
    const fast = await new Promise<boolean>((tell) => {
      const patience = setTimeout(() => tell(false), PATIENCE_MS);
      const say = (yes: boolean) => (clearTimeout(patience), tell(yes));
      worker.onerror = () => say(false); // blocked, no WebGL, or offline before it was ever saved
      worker.onmessage = ({ data }: MessageEvent<Answer>) => say(data.is === 'ready' && data.ms <= SLOW_MS);
      worker.postMessage({ do: 'start', font, look: LOOK });
    });
    if (fast) return connect(worker);
    worker.terminate();
    return null;
  })();
  return loading;
}
