// Registers the service worker (public/sw.js is built from sw/sw.js). Production builds only: in development
// a worker that caches files would hide every edit. A failed registration is not an error for the fan,
// the site just does not work offline.
export function registerServiceWorker(
  prod: boolean = import.meta.env.PROD,
  nav: Pick<Navigator, 'serviceWorker'> | undefined = typeof navigator === 'undefined' ? undefined : navigator,
  win: Pick<Window, 'addEventListener'> = window,
): void {
  if (!prod || !nav || !('serviceWorker' in nav)) return;
  // after load, so saving the app never competes with showing it
  win.addEventListener('load', () => {
    nav.serviceWorker.register('/sw.js').catch((err: unknown) => console.warn('Service worker not registered', err));
  });
}
