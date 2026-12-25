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
  useSettings.setState({ theme: 'device', motion: 'normal', celebrations: true, spoken: 'key' });
});

describe('appearance and movement', () => {
  it('follow the device until the fan chooses', () => {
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

  it('a damaged or missing entry means the defaults', () => {
    localStorage.setItem('krikbuzz:v1:settings', '{broken');
    start();
    expect(html.dataset.theme).toBe('light');
  });
});
