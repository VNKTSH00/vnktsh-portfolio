/* Sunlight or moonlight, to match vnktsh.com: the choice made with the site's
   Moonlight switch, or the device's if none was made. The site and this app
   share an address, so they share the browser's storage too. Runs before the
   first paint, and a file rather than inline because of the page's CSP.
   The Windows, Mac and Android apps stay in sunlight, like their windows. */
(function (d, w) {
  if (w.AndroidHost || (w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.pel) || (w.chrome && w.chrome.webview)) return;
  var dark = matchMedia('(prefers-color-scheme: dark)');
  var bar = d.querySelector('meta[name="theme-color"]');
  var day = bar.content;
  function set() {
    var t;
    try { t = localStorage.getItem('vnktsh-theme'); } catch (e) { /* storage blocked */ }
    if (t !== 'sun' && t !== 'moon') t = dark.matches ? 'moon' : 'sun';
    d.documentElement.dataset.theme = t;
    bar.content = t === 'moon' ? '#131c2b' : day;
  }
  set();
  dark.addEventListener('change', set);
  w.addEventListener('storage', set); // switched in another tab
  w.addEventListener('pageshow', set); // or before coming Back here
})(document, window);
