import { describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from '../src/lib/register-sw';

function fakes(register = vi.fn().mockResolvedValue({})) {
  let onLoad: (() => void) | undefined;
  const win = { addEventListener: vi.fn((type: string, cb: () => void) => type === 'load' && (onLoad = cb)) };
  const nav = { serviceWorker: { register } } as unknown as Navigator;
  return { win: win as unknown as Window, nav, register, load: () => onLoad?.() };
}

describe('registerServiceWorker', () => {
  it('registers /sw.js after the page has loaded, in production', () => {
    const f = fakes();
    registerServiceWorker(true, f.nav, f.win);
    expect(f.register).not.toHaveBeenCalled(); // not before load
    f.load();
    expect(f.register).toHaveBeenCalledWith('/sw.js');
  });

  it('does nothing in development, where a caching worker would hide every edit', () => {
    const f = fakes();
    registerServiceWorker(false, f.nav, f.win);
    expect(f.win.addEventListener).not.toHaveBeenCalled();
  });

  it('does nothing where service workers do not exist', () => {
    const f = fakes();
    registerServiceWorker(true, {} as Navigator, f.win);
    registerServiceWorker(true, undefined, f.win);
    expect(f.win.addEventListener).not.toHaveBeenCalled();
  });

  it('a refused registration is a warning, never an error that reaches the fan', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const f = fakes(vi.fn().mockRejectedValue(new Error('SecurityError')));
    registerServiceWorker(true, f.nav, f.win);
    f.load();
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith('Service worker not registered', expect.any(Error)));
    warn.mockRestore();
  });

  it('is not registered by importing the app in tests (PROD is false there)', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(() => registerServiceWorker()).not.toThrow();
  });
});
