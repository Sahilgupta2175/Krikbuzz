import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const html = readFileSync('index.html', 'utf8');
const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as { icons: { src: string }[] };

it('every icon the browser is told about exists, and the tab shows the ball of the wordmark', () => {
  const named = [...[...html.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*href="([^"]+)"/g)].map((m) => m[1] as string), ...manifest.icons.map((i) => i.src)];
  expect(named.length).toBeGreaterThanOrEqual(7);
  for (const file of named) expect(existsSync(`public${file}`), file).toBe(true);
  const [, svg] = /href="([^"]+\.svg)"/.exec(html) as RegExpExecArray;
  expect(readFileSync(`public${svg}`, 'utf8')).toContain('#8d253d'); // the oxblood half
});
