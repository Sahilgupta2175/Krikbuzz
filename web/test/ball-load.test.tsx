import { act, render } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

// The ball is drawn in a worker. This one answers as the test tells it to.
type Said = { do: string; [key: string]: unknown };
class FakeWorker {
  static last: FakeWorker;
  static answer: (w: FakeWorker, m: Said) => void;
  said: Said[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  terminated = false;
  constructor() {
    FakeWorker.last = this;
  }
  postMessage(m: Said) {
    this.said.push(m);
    queueMicrotask(() => FakeWorker.answer(this, m));
  }
  terminate() {
    this.terminated = true;
  }
  tell(data: unknown) {
    this.onmessage?.({ data });
  }
}
const ready = (ms: number) => (w: FakeWorker, m: Said) => {
  if (m.do === 'start') w.tell({ is: 'ready', ms });
  if (m.do === 'roll') w.tell({ is: 'drawn', id: m.id });
};

beforeEach(() => {
  vi.resetModules(); // it is asked for once in the life of a page
  vi.stubGlobal('Worker', FakeWorker);
  vi.stubGlobal('OffscreenCanvas', class {});
  vi.stubGlobal('requestIdleCallback', (go: () => void) => go());
  HTMLCanvasElement.prototype.transferControlToOffscreen = () => ({}) as OffscreenCanvas;
  FakeWorker.answer = ready(8);
});
const load = async () => (await import('../src/features/ball/load')).loadBall();

it('is ready once the worker has drawn a ball fast enough', async () => {
  expect(await load()).not.toBeNull();
});
it.each([
  ['a slow device', () => (FakeWorker.answer = ready(120))],
  ['a worker that fails', () => (FakeWorker.answer = (w) => w.onerror?.())],
  ['a browser that cannot draw in a worker', () => vi.stubGlobal('OffscreenCanvas', undefined)],
  ['data saver', () => vi.stubGlobal('navigator', { ...navigator, connection: { saveData: true } })],
])('%s: no 3D, and nothing left running', async (_what, set) => {
  FakeWorker.last = undefined as never;
  set();
  expect(await load()).toBeNull();
  expect(FakeWorker.last?.terminated ?? true).toBe(true);
});

it('the picture stays until the ball is drawn, and comes back if the device takes 3D away', async () => {
  const { RestingBall } = await import('../src/features/ball/RestingBall');
  const view = render(<RestingBall />);
  expect(view.container.querySelector('img')).toBeTruthy();
  await act(async () => void (await new Promise((r) => setTimeout(r, 20))));
  expect(view.container.querySelector('img')).toBeNull();
  expect(view.container.querySelector('canvas')).toBeTruthy();
  await act(async () => FakeWorker.last.tell({ is: 'lost' }));
  expect(view.container.querySelector('img')).toBeTruthy();
});
