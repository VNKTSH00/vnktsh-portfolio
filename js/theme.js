/* Sunlight or moonlight, settled before the first paint: the visitor's own
   choice if they've made one, otherwise whatever their device uses.

   Loaded in every page's <head>, ahead of the stylesheet, so the page never
   flashes the wrong theme. It's a file rather than an inline script because
   Beam's Content-Security-Policy only allows scripts from this site. The
   switch itself is in main.js. */
(function (d) {
  var t;
  try { t = localStorage.getItem('vnktsh-theme'); } catch (e) { /* storage blocked */ }
  if (t !== 'sun' && t !== 'moon') {
    t = matchMedia('(prefers-color-scheme: dark)').matches ? 'moon' : 'sun';
  }
  d.documentElement.dataset.theme = t;
  var bar = d.querySelector('meta[name="theme-color"]');
  if (t === 'moon' && bar) bar.content = '#0d1420'; // --paper by moonlight
})(document);
