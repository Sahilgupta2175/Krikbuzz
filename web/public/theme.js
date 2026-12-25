// Runs before the first paint, so the page never flashes in the wrong colours. A file of its own because the site's
// Content-Security-Policy allows no inline script. src/stores/settings.ts writes the choices and calls look() again.
(function () {
  var night = matchMedia('(prefers-color-scheme: dark)');
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var root = document.documentElement;
  window.krikbuzzLook = function (chosen) {
    var s = chosen;
    if (!s) {
      try {
        s = JSON.parse(localStorage.getItem('krikbuzz:v1:settings')).state;
      } catch {
        s = {};
      }
    }
    var dark = s.theme === 'dark' || (s.theme !== 'light' && night.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.motion = s.motion === 'less' || calm.matches ? 'less' : 'normal';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#281d21' : '#f6eddf';
  };
  window.krikbuzzLook();
  var again = function () { window.krikbuzzLook(); };
  night.addEventListener('change', again);
  calm.addEventListener('change', again);
})();
