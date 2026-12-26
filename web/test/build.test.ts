import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { apiIsAllowed, serviceWorkerSource } from '../build';

interface Rule { source: string; headers: { key: string; value: string }[] }
const { headers } = JSON.parse(readFileSync('vercel.json', 'utf8')) as { headers: Rule[] };
const header = (source: string, key: string) => headers.find((h) => h.source === source)?.headers.find((h) => h.key === key)?.value ?? '';
const csp = header('/(.*)', 'Content-Security-Policy');

describe('the offline worker of a build', () => {
  const folder = () => {
    const dir = mkdtempSync(join(tmpdir(), 'krikbuzz-public-'));
    cpSync('public', dir, { recursive: true });
    return dir;
  };
  const versionOf = (source: string) => /const VERSION = "([0-9a-f]{8})"/.exec(source)?.[1];
  it('has the same version for the same files, and another one when a file without a hash in its name changed', () => {
    const dir = folder();
    const first = versionOf(serviceWorkerSource(['assets/a-123.js'], dir));
    expect(first).toBeTruthy();
    expect(versionOf(serviceWorkerSource(['assets/a-123.js'], dir))).toBe(first);
    writeFileSync(join(dir, 'theme.js'), '// changed');
    expect(versionOf(serviceWorkerSource(['assets/a-123.js'], dir))).not.toBe(first);
    expect(versionOf(serviceWorkerSource(['assets/b-456.js'], folder()))).not.toBe(first);
  });
});

describe('the headers of the site', () => {
  it('lets the page talk to its own API and to no other host', () => {
    const connect = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('connect-src'));
    expect(connect).not.toContain('*');
    expect(connect?.split(' ')).toHaveLength(4); // connect-src, 'self', the API, its WebSocket
  });
  it('a build for an API that the headers block is refused, a local one is not', () => {
    const [https, wss] = csp.match(/(https|wss):\/\/[^ ;]+/g) as [string, string];
    expect(() => apiIsAllowed(csp, https, wss)).not.toThrow();
    expect(() => apiIsAllowed(csp, 'http://localhost:8080', 'ws://localhost:8080')).not.toThrow();
    expect(() => apiIsAllowed(csp, undefined, undefined)).not.toThrow();
    expect(() => apiIsAllowed(csp, 'https://other.onrender.com', wss)).toThrow(/other\.onrender\.com.*vercel\.json/);
    expect(() => apiIsAllowed(csp, https, 'wss://other.onrender.com')).toThrow(/vercel\.json/);
  });
  it('files with a hash in their name are kept for a year, the worker is always asked for again', () => {
    expect(header('/assets/(.*)', 'Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect(header('/sw.js', 'Cache-Control')).toBe('no-cache');
  });
});
