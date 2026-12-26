import { act, render } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Pose, Scene } from '../src/features/ball/load';
import { bowl } from './helpers/innings-data';

const calls: string[] = [];
let on: { mounted: () => void; drawn: () => void; lost: () => void };
let last: Pose | undefined;
const scene: Scene = { size: () => void calls.push('size'), dress: () => void calls.push('dress'), marks: (l) => void calls.push(`marks ${l.length}`), draw: (p) => void (last = p), dispose: () => void calls.push('dispose') };
const ball = { rest: vi.fn(), mount: vi.fn((_c: HTMLCanvasElement, listener: typeof on) => ((on = listener), scene)) };
const load = vi.hoisted(() => ({ ball: null as unknown }));
vi.mock('../src/features/ball/load', async (original) => ({ ...(await original<object>()), loadBall: () => Promise.resolve(load.ball) }));
const { Hero } = await import('../src/features/landing/Hero');

const wait = (ms = 60) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const show = (codes = '1 6 0') => <Hero balls={bowl(codes)} actions={<button type="button">Follow live</button>} card={<p>112/2</p>} />;

beforeEach(() => {
  calls.length = 0;
  last = undefined;
  load.ball = ball;
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('innerHeight', 844);
  vi.stubGlobal('scrollY', 0);
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { return (this as HTMLElement).classList.contains('stage') ? 3200 : 0; } });
});
const stage = (view: ReturnType<typeof render>) => view.container.querySelector('.stage') as HTMLElement;

it('is complete without 3D: headline, button, card, picture, and no trace of the story', async () => {
  load.ball = null;
  const view = render(show());
  await wait();
  expect(stage(view).className).toBe('stage');
  expect(view.getByRole('heading', { level: 1 })).toBeTruthy();
  expect(view.getByRole('button', { name: 'Follow live' })).toBeTruthy();
  expect(view.container.querySelectorAll('canvas')).toHaveLength(0);
});

it('keeps the picture until the 3D ball is really drawn, then shows the innings on it', async () => {
  const view = render(show());
  await wait();
  expect(stage(view).className).toBe('stage'); // still building
  await act(async () => on.mounted());
  await wait();
  expect(stage(view).classList.contains('on')).toBe(true);
  expect(stage(view).classList.contains('drawn')).toBe(false); // the picture still lies there
  await act(async () => on.drawn());
  expect(stage(view).classList.contains('drawn')).toBe(true);
  expect(calls).toContain('marks 3');
  expect(last).toBeDefined();
  view.rerender(show('1 6 0 4'));
  await wait();
  expect(calls).toContain('marks 4');
  view.unmount();
  expect(calls).toContain('dispose');
});

it('never starts under the eyes of a fan who has already scrolled on, or in a very low window', async () => {
  vi.stubGlobal('scrollY', 300);
  const view = render(show());
  await wait();
  await act(async () => on.mounted());
  await wait();
  expect(stage(view).className).toBe('stage');
  view.unmount();

  vi.stubGlobal('scrollY', 0);
  vi.stubGlobal('innerHeight', 400);
  ball.mount.mockClear();
  render(show());
  await wait();
  expect(ball.mount).not.toHaveBeenCalled();
});

it('goes back to the plain screen when the device takes 3D away', async () => {
  const view = render(show());
  await wait();
  await act(async () => on.mounted());
  await wait();
  await act(async () => on.lost());
  expect(stage(view).className).toBe('stage');
  expect(view.container.querySelectorAll('canvas')).toHaveLength(0);
});
