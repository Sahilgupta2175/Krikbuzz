import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// Emits /sw.js: sw/sw.js with this build's file list and a version that changes whenever a file does.
// Of the font only the Latin letters are saved up front, and the 3D ball is not: both are saved the first time they are used.
function serviceWorker(): Plugin {
  return {
    name: 'krikbuzz-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.includes('ball-worker') && ( /\.(js|css)$/.test(f) || /-latin-wdth-normal-[^/]*\.woff2$/.test(f)));
      const template = readFileSync(new URL('./sw/sw.js', import.meta.url), 'utf8');
      const precache = ['/', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png', '/icon-512.png', '/theme.js', '/ball.webp', ...files.map((f) => `/${f}`)];
      const version = createHash('sha1').update(template).update(files.join()).digest('hex').slice(0, 8);
      const source = template
        .replace("/*__VERSION__*/ 'dev'", JSON.stringify(version))
        .replace("/*__PRECACHE__*/ ['/']", JSON.stringify(precache));
      if (source === template) throw new Error('sw/sw.js markers not found');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  test: {
    environment: 'jsdom',
    setupFiles: ['test/setup.ts'],
    include: ['test/**/*.test.{ts,tsx}'],
    css: false,
  },
});
