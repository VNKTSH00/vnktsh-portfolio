/* Short addresses (pdf/, marginalia/): go straight to the app named in data-to.
   A file, not an inline script, because those pages' Content-Security-Policy
   only allows files. That keeps Cloudflare's added scripts off them, as on the
   app pages, and is what the site's privacy policy says. */
(function (d) {
  var t;
  try { t = localStorage.getItem('vnktsh-theme'); } catch (e) { /* storage blocked */ }
  if (t ? t === 'moon' : matchMedia('(prefers-color-scheme: dark)').matches) d.documentElement.className = 'moon';
  location.replace(d.currentScript.dataset.to + location.search + location.hash);
})(document);
