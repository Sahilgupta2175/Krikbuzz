import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

const PUBLIC_FILES = ['manifest.webmanifest', 'logo.svg', 'icon-192.png', 'icon-512.png', 'theme.js', 'ball.webp'];

/**
 * sw/sw.js with this build's file list and a version that changes whenever a file does. The names of the built files hold
 * a hash of their content, the public ones do not, so those are read: a phone would keep the old one for ever otherwise.
 */
export function serviceWorkerSource(files: string[], publicDir = 'public'): string {
  const template = readFileSync('sw/sw.js', 'utf8');
  const hash = createHash('sha1').update(template).update(files.join());
  for (const f of PUBLIC_FILES) hash.update(readFileSync(join(publicDir, f)));
  const source = template
    .replace("/*__VERSION__*/ 'dev'", JSON.stringify(hash.digest('hex').slice(0, 8)))
    .replace("/*__PRECACHE__*/ ['/']", JSON.stringify(['/', ...[...PUBLIC_FILES, ...files].map((f) => `/${f}`)]));
  if (source === template) throw new Error('sw/sw.js markers not found');
  return source;
}

/** Throws when the browser would refuse to connect to the API of this build. Only a host on the internet is checked. */
export function apiIsAllowed(csp: string, ...urls: (string | undefined)[]): void {
  for (const url of urls) {
    if (!url || ['localhost', '127.0.0.1'].includes(new URL(url).hostname)) continue;
    const { protocol, host } = new URL(url);
    if (!csp.split(/[ ;]+/).includes(`${protocol}//${host}`)) throw new Error(`${protocol}//${host} is missing from connect-src in web/vercel.json, so the live page could not reach it`);
  }
}

// Of the font only the Latin letters are saved up front, and the 3D ball is not: both are saved the first time they are used.
export function krikbuzz(): Plugin {
  return {
    name: 'krikbuzz',
    apply: 'build',
    configResolved({ env }) {
      apiIsAllowed(readFileSync('vercel.json', 'utf8'), env.VITE_API_URL as string | undefined, env.VITE_WS_URL as string | undefined);
    },
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.includes('ball-worker') && (/\.(js|css)$/.test(f) || /-latin-wdth-normal-[^/]*\.woff2$/.test(f)));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorkerSource(files) });
    },
  };
}
