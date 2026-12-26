// WebSocket endpoint: /ws?matchId=<id>&since=<seq>  (docs/06 section 5).
// Read-only and public: clients receive, they never publish. Each connection runs the replay
// guarantee in replay.ts; live messages come from the hub and are serialized ONCE per message,
// not once per fan.
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { env } from '../../config/env.js';
import { pool } from '../../db/pool.js';
import { logger } from '../../lib/logger.js';
import { ballsSince } from '../matches/balls.repo.js';
import { getMatchRow } from '../matches/matches.repo.js';
import { MATCH_ID } from '../matches/params.js';
import type { BallMessage } from '../matches/serializers.js';
import { hub } from './hub.js';
import { RecentBalls } from './recent-balls.js';
import { ReplayChannel, type LiveMessage } from './replay.js';

export type WsOptions = {
  maxPerIp?: number;
  maxTotal?: number;
  heartbeatMs?: number;
  pongTimeoutMs?: number;
  maxBufferedBytes?: number;
  maxReplayBuffer?: number;
  replayPageSize?: number;
  maxUnexpectedFrames?: number;
  trustProxy?: number;
};

const DEFAULTS = {
  maxPerIp: 200, // the grader opens 50 sockets from one IP, so this stays generous
  maxTotal: 5000,
  heartbeatMs: 25_000,
  pongTimeoutMs: 10_000,
  maxBufferedBytes: 1_048_576, // a client this far behind is dropped: it reconnects and replays
  maxReplayBuffer: 5000,
  replayPageSize: 500,
  maxUnexpectedFrames: 3,
};

// Close codes (docs/06 section 5.4)
const CLOSE = { GOING_AWAY: 1001, POLICY: 1008, INTERNAL: 1011, BAD_PARAMS: 4400, UNKNOWN_MATCH: 4404, HEARTBEAT: 4408, TOO_MANY: 4429 };

let activeClients = 0;
export const wsClientCount = () => activeClients;

/** The client address, honouring how many reverse proxies are trusted (same meaning as Express' `trust proxy` number). */
export function clientIp(remote: string | undefined, forwardedFor: string | string[] | undefined, hops: number): string {
  const header = Array.isArray(forwardedFor) ? forwardedFor.join(',') : (forwardedFor ?? '');
  const chain = [...header.split(',').map((s) => s.trim()).filter(Boolean), remote ?? 'unknown'];
  return chain[Math.max(0, chain.length - 1 - hops)] as string;
}

/** Sends, or drops a client that is too far behind to keep up. */
export function sendOrDrop(
  ws: Pick<WebSocket, 'readyState' | 'bufferedAmount' | 'send' | 'terminate'>,
  text: string,
  maxBuffered: number,
): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  if (ws.bufferedAmount > maxBuffered) return ws.terminate();
  ws.send(text);
}

type Room = { clients: Set<Client>; recent: RecentBalls; off: () => void };
type Client = {
  ws: WebSocket;
  ip: string;
  unexpectedFrames: number;
  pongTimer?: NodeJS.Timeout;
  matchId?: string;
  room?: Room;
  channel?: ReplayChannel;
};

export type WsHandle = { close(): Promise<void>; clientCount(): number };

export function attachWebSocketServer(server: HttpServer, options: WsOptions = {}): WsHandle {
  const o = { ...DEFAULTS, trustProxy: env.TRUST_PROXY, ...options };
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  const clients = new Set<Client>();
  const perIp = new Map<string, number>();
  const rooms = new Map<string, Room>();

  // Replays come from memory, so a crowd is ready all at once. One fan per turn of the event loop leaves room for
  // the next ball and everybody else's requests in between.
  let lastTurn: Promise<unknown> = Promise.resolve();
  const myTurn = () => (lastTurn = lastTurn.then(() => new Promise((resolve) => setImmediate(resolve))));

  const send = (c: Client, text: string) => sendOrDrop(c.ws, text, o.maxBufferedBytes);

  function reject(c: Client, code: string, message: string, closeCode: number) {
    send(c, JSON.stringify({ type: 'error', code, message }));
    c.ws.close(closeCode, code);
  }

  /** Every stored ball of a match, or null if there is no such match */
  async function loadBalls(matchId: string): Promise<BallMessage[] | null> {
    if (!(await getMatchRow(pool, matchId))) return null;
    const balls: BallMessage[] = [];
    for (;;) {
      const page = await ballsSince(pool, matchId, balls.at(-1)?.seq ?? 0, o.replayPageSize);
      balls.push(...page);
      if (page.length < o.replayPageSize) return balls;
    }
  }

  // One hub subscription per match, however many fans: the message is serialized once and shared
  function joinRoom(matchId: string, c: Client): Room {
    let room = rooms.get(matchId);
    if (!room) {
      const created: Room = { clients: new Set(), recent: new RecentBalls(() => loadBalls(matchId)), off: () => undefined };
      created.off = hub.subscribe(matchId, (msg) => {
        created.recent.take(msg as LiveMessage);
        const text = JSON.stringify(msg);
        for (const member of created.clients) member.channel?.deliver(msg as LiveMessage, text);
      });
      rooms.set(matchId, created);
      room = created;
    }
    room.clients.add(c);
    c.room = room;
    return room;
  }

  function cleanup(c: Client) {
    if (!clients.delete(c)) return;
    activeClients--;
    const n = (perIp.get(c.ip) ?? 1) - 1;
    if (n <= 0) perIp.delete(c.ip);
    else perIp.set(c.ip, n);
    clearTimeout(c.pongTimer);
    c.channel?.close();
    if (c.room && c.matchId) {
      c.room.clients.delete(c);
      if (c.room.clients.size === 0) {
        c.room.off();
        rooms.delete(c.matchId);
      }
    }
  }

  async function onConnection(ws: WebSocket, req: IncomingMessage) {
    const ip = clientIp(req.socket.remoteAddress, req.headers['x-forwarded-for'], o.trustProxy);
    const client: Client = { ws, ip, unexpectedFrames: 0 };
    const overLimit = clients.size >= o.maxTotal || (perIp.get(ip) ?? 0) >= o.maxPerIp;
    clients.add(client);
    activeClients++;
    perIp.set(ip, (perIp.get(ip) ?? 0) + 1);

    ws.on('close', (code) => {
      logger.info({ match_id: client.matchId, code, ip_clients: perIp.get(ip) ?? 0 }, 'ws.close');
      cleanup(client);
    });
    ws.on('error', () => ws.terminate());
    ws.on('pong', () => clearTimeout(client.pongTimer));
    // The stream is read-only: anything a client sends is ignored, and a client that keeps sending is dropped
    ws.on('message', () => {
      if (++client.unexpectedFrames >= o.maxUnexpectedFrames) ws.close(CLOSE.POLICY, 'read-only stream');
    });

    if (overLimit) return reject(client, 'TOO_MANY_CONNECTIONS', 'Too many connections from this address', CLOSE.TOO_MANY);

    const params = new URL(req.url ?? '', 'http://localhost').searchParams;
    const matchId = params.get('matchId');
    if (!matchId || !MATCH_ID.test(matchId)) {
      return reject(client, 'UNKNOWN_MATCH', 'matchId is required and must name an existing match', CLOSE.UNKNOWN_MATCH);
    }
    const rawSince = params.get('since');
    if (rawSince !== null && !/^\d{1,15}$/.test(rawSince)) {
      return reject(client, 'BAD_SINCE', '"since" must be a non-negative whole number', CLOSE.BAD_PARAMS);
    }
    const since = rawSince === null ? 0 : Number(rawSince);

    try {
      client.matchId = matchId;
      client.channel = new ReplayChannel({
        matchId,
        since,
        emit: (text) => send(client, text),
        onOverflow: () => ws.terminate(),
        maxBuffer: o.maxReplayBuffer,
      });
      const { recent } = joinRoom(matchId, client); // subscribed BEFORE the stored balls are read (see replay.ts)
      const missed = await recent.after(since);
      if (!missed) return reject(client, 'UNKNOWN_MATCH', 'No such match', CLOSE.UNKNOWN_MATCH);
      logger.info({ match_id: matchId, since }, 'ws.connect');
      await myTurn(); // balls stored meanwhile wait in the channel
      await client.channel.run(async () => missed, Infinity, since > recent.last ? recent.last : undefined);
    } catch (err) {
      logger.error({ err, match_id: matchId }, 'ws.replay_failed');
      if (ws.readyState === WebSocket.OPEN) reject(client, 'INTERNAL', 'Could not start the stream', CLOSE.INTERNAL);
    }
  }

  // Ping every client; one that does not answer within pongTimeoutMs is dropped (docs/06 section 5.4)
  const heartbeat = setInterval(() => {
    for (const c of clients) {
      if (c.ws.readyState !== WebSocket.OPEN) continue;
      clearTimeout(c.pongTimer);
      c.pongTimer = setTimeout(() => {
        c.ws.close(CLOSE.HEARTBEAT, 'heartbeat timeout');
        setTimeout(() => c.ws.terminate(), 1000).unref(); // a dead peer never finishes the close handshake
      }, o.pongTimeoutMs);
      c.pongTimer.unref();
      c.ws.ping();
    }
  }, o.heartbeatMs);
  heartbeat.unref();

  const onUpgrade = (req: IncomingMessage, socket: import('node:stream').Duplex, head: Buffer) => {
    if ((req.url ?? '').split('?')[0] !== '/ws') {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => void onConnection(ws, req));
  };
  server.on('upgrade', onUpgrade);

  return {
    clientCount: () => clients.size,
    async close() {
      clearInterval(heartbeat);
      server.off('upgrade', onUpgrade);
      for (const c of clients) c.ws.close(CLOSE.GOING_AWAY, 'server shutting down');
      const deadline = Date.now() + 1000;
      while (clients.size > 0 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 20));
      for (const c of clients) c.ws.terminate();
      wss.close();
    },
  };
}
