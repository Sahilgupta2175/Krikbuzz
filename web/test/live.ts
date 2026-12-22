import { act, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { FakeSocket, makeBall } from './helpers';

export const send = async (msg: unknown) => {
  await act(async () => {
    FakeSocket.last.send(msg);
    for (let i = 0; i < 30; i++) await Promise.resolve();
  });
};

// The page is open and its feed is loaded: balls 1..lastSeq replayed, then replay_complete
export async function goLive(lastSeq = 3) {
  await waitFor(() => expect(FakeSocket.all).toHaveLength(1));
  await act(async () => FakeSocket.last.open());
  for (let s = 1; s <= lastSeq; s++) await send(makeBall(s));
  await send({ type: 'replay_complete', match_id: 'demo', last_seq: lastSeq });
}
