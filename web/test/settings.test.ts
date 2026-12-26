import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lessMovement, useSettings } from '../src/stores/settings';

const html = document.documentElement;
const device = { dark: false, calm: false };
const start = () => new Function(readFileSync('public/theme.js', 'utf8'))();

beforeEach(() => {
  Object.assign(device, { dark: false, calm: false });
  document.head.innerHTML = '<meta name="theme-color" content="">';
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('dark') ? device.dark : device.calm, addEventListener: () => {} }));
  useSettings.setState({ theme: 'light', motion: 'normal', celebrations: true, spoken: 'key' });
  localStorage.clear(); // a first visit
});

describe('appearance and movement', () => {
  it('start as the device is, until the fan chooses', () => {
    Object.assign(device, { dark: true, calm: true });
    start();
    expect(html.dataset.theme).toBe('dark');
    expect(lessMovement()).toBe(true);
  });

  it('a choice wins over the device, at once and after a reload', () => {
    device.dark = true;
    start();
    useSettings.getState().set({ theme: 'light', motion: 'less' });
    expect(html.dataset.theme).toBe('light');
    expect(lessMovement()).toBe(true);
    html.dataset.theme = '';
    start();
    expect(html.dataset.theme).toBe('light');
  });

  it('"like my device", a choice of the first version, is read as the device is now', () => {
    localStorage.setItem('krikbuzz:v1:settings', JSON.stringify({ state: { theme: 'device', motion: 'less' }, version: 0 }));
    device.dark = true;
    start();
    expect(html.dataset.theme).toBe('dark');
    expect(lessMovement()).toBe(true);
  });

  it('a damaged or missing entry means the defaults', () => {
    localStorage.setItem('krikbuzz:v1:settings', '{broken');
    start();
    expect(html.dataset.theme).toBe('light');
  });
});
