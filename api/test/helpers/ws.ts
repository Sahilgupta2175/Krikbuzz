import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocket } from 'ws';
import { createApp } from '../../src/app.js';
import { attachWebSocketServer, type WsOptions } from '../../src/modules/realtime/ws-server.js';

export type Msg = { type: string; seq?: number; [k: string]: unknown };

export async function startServer(options: WsOptions = {}) {
  const server: Server = createServer(createApp());
  const handle = attachWebSocketServer(server, options);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    port,
    http: `http://127.0.0.1:${port}`,
    handle,
    wsUrl: (query: string) => `ws://127.0.0.1:${port}/ws${query}`,
    async close() {
      await handle.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

// A WebSocket client that records every message with the time it arrived
export class TestClient {
  messages: Msg[] = [];
  receivedAt: number[] = [];
  closed: { code: number; reason: string } | null = null;
  private constructor(readonly ws: WebSocket) {
    ws.on('message', (data) => {
      this.messages.push(JSON.parse(data.toString()) as Msg);
      this.receivedAt.push(Date.now());
    });
    ws.on('close', (code, reason) => {
      this.closed = { code, reason: reason.toString() };
    });
    ws.on('error', () => undefined);
  }

  static async connect(url: string, opts: { autoPong?: boolean } = {}): Promise<TestClient> {
    const ws = new WebSocket(url, { autoPong: opts.autoPong ?? true });
    const client = new TestClient(ws);
    await new Promise<void>((resolve) => {
      ws.once('open', () => resolve());
      ws.once('close', () => resolve());
      ws.once('unexpected-response', () => resolve());
    });
    return client;
  }

  balls = () => this.messages.filter((m) => m.type === 'ball');
  ballSeqs = () => this.balls().map((m) => m.seq as number);
  of = (type: string) => this.messages.filter((m) => m.type === type);

  async waitFor(predicate: () => boolean, ms = 4000): Promise<void> {
    const end = Date.now() + ms;
    while (!predicate()) {
      if (Date.now() > end) throw new Error(`timed out waiting (messages so far: ${JSON.stringify(this.messages.map((m) => m.type + (m.seq ?? '')))})`);
      await new Promise((r) => setTimeout(r, 5));
    }
  }

  waitForReplayComplete = () => this.waitFor(() => this.of('replay_complete').length > 0);
  waitForClose = () => this.waitFor(() => this.closed !== null);
  close = () => this.ws.close();
}
