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
