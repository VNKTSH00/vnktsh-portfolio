/* The loading screen in the site's sunlight or moonlight, before Flutter
   starts. Same choice as vnktsh.com's own js/theme.js; once the app is up,
   lib/core/site_theme_web.dart takes over. A file, not an inline script,
   because the page's Content-Security-Policy only allows files. */
(function (d) {
  var t;
  try { t = localStorage.getItem('vnktsh-theme'); } catch (e) { /* storage blocked */ }
  if (t !== 'sun' && t !== 'moon') {
    t = matchMedia('(prefers-color-scheme: dark)').matches ? 'moon' : 'sun';
  }
  d.documentElement.dataset.theme = t;
  var bar = d.querySelector('meta[name="theme-color"]');
  if (t === 'moon' && bar) bar.content = '#17181c';
})(document);
