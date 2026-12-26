import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useCooldown } from '../src/lib/use-cooldown';

it('starts at the seconds it was given, even if the clock ticks while it starts', () => {
  let ms = 1_000_000;
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => ms++);
  const { result, unmount } = renderHook(() => useCooldown());
  act(() => result.current[1](1));
  expect(result.current[0]).toBe(1);
  unmount();
  clock.mockRestore();
});

it('is quiet once the time is over', () => {
  vi.useFakeTimers();
  let renders = 0;
  const { result, unmount } = renderHook(() => (renders++, useCooldown()));
  act(() => result.current[1](2));
  act(() => void vi.advanceTimersByTime(1000));
  expect(result.current[0]).toBe(1);
  act(() => void vi.advanceTimersByTime(1500));
  expect(result.current[0]).toBe(0);
  const before = renders;
  for (let i = 0; i < 20; i++) act(() => void vi.advanceTimersByTime(250));
  expect(renders).toBe(before);
  unmount();
  vi.useRealTimers();
});
