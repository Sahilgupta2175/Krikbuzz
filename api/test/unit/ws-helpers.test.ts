import { describe, expect, it, vi } from 'vitest';
import { clientIp, sendOrDrop } from '../../src/modules/realtime/ws-server.js';

describe('clientIp (same meaning as Express "trust proxy" = number of proxies)', () => {
  it('uses the socket address when no proxy is trusted, ignoring a spoofed X-Forwarded-For', () => {
    expect(clientIp('10.0.0.5', '1.2.3.4', 0)).toBe('10.0.0.5');
  });
  it('with 1 trusted proxy, the client is the last X-Forwarded-For entry', () => {
    expect(clientIp('10.0.0.5', '9.9.9.9, 1.2.3.4', 1)).toBe('1.2.3.4'); // 9.9.9.9 was supplied by the client and is ignored
  });
  it('with 2 trusted proxies, the client is the second from the right', () => {
    expect(clientIp('10.0.0.5', '1.2.3.4, 172.16.0.1', 2)).toBe('1.2.3.4');
  });
  it('falls back to the leftmost known address if there are fewer hops than expected', () => {
    expect(clientIp('10.0.0.5', undefined, 3)).toBe('10.0.0.5');
  });
  it('handles an array header and a missing socket address', () => {
    expect(clientIp(undefined, ['1.2.3.4'], 1)).toBe('1.2.3.4');
    expect(clientIp(undefined, undefined, 0)).toBe('unknown');
  });
});

describe('sendOrDrop (backpressure)', () => {
  const fake = (over: Partial<{ readyState: 0 | 1 | 2 | 3; bufferedAmount: number }> = {}) => ({
    readyState: 1 as 0 | 1 | 2 | 3,
    bufferedAmount: 0,
    send: vi.fn(),
    terminate: vi.fn(),
    ...over,
  });

  it('sends to a healthy client', () => {
    const ws = fake();
    sendOrDrop(ws, 'x', 1000);
    expect(ws.send).toHaveBeenCalledWith('x');
    expect(ws.terminate).not.toHaveBeenCalled();
  });
  it('drops a client that is too far behind instead of buffering without limit', () => {
    const ws = fake({ bufferedAmount: 2000 });
    sendOrDrop(ws, 'x', 1000);
    expect(ws.send).not.toHaveBeenCalled();
    expect(ws.terminate).toHaveBeenCalledOnce();
  });
  it('never sends to a socket that is not open', () => {
    const ws = fake({ readyState: 3 });
    sendOrDrop(ws, 'x', 1000);
    expect(ws.send).not.toHaveBeenCalled();
    expect(ws.terminate).not.toHaveBeenCalled();
  });
});
