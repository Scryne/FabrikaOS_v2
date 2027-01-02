// İlk boyamadan önce temayı uygular; kural src/tema/temaDeposu.ts ile aynıdır.
(function () {
  var t = null;
  try {
    t = localStorage.getItem('fabrikaos.tema');
  } catch (e) {
    /* depolama kapalı */
  }
  if (t !== 'light' && t !== 'dark')
    t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = t === 'dark' ? '#0e0f10' : '#f6f6f7';
})();
