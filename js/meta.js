/* Consenso cookie + Meta Pixel + Conversions API (alexgiannola.it)
   Il Pixel e l'invio server partono SOLO dopo il consenso esplicito. */
(function () {
  'use strict';
  var PIXEL_ID = '4180377735591547';
  var KEY = 'ag_cookie_consent_v1';
  var API = '/api/meta-event';
  var pixelLoaded = false;

  function lsGet() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function lsSet(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function cookie(n) {
    var m = document.cookie.match('(?:^|; )' + n + '=([^;]*)');
    return m ? decodeURIComponent(m[1]) : '';
  }
  function eid() {
    return 'ag-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }
  function granted() { return lsGet() === 'granted'; }

  /* ---------- Meta Pixel ---------- */
  function loadPixel() {
    if (pixelLoaded) return;
    pixelLoaded = true;
    (function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', PIXEL_ID);
    track('PageView');
  }

  function unloadPixel() {
    if (window.fbq) { try { window.fbq('consent', 'revoke'); } catch (e) {} }
    ['_fbp', '_fbc'].forEach(function (n) {
      document.cookie = n + '=; Max-Age=0; path=/';
      document.cookie = n + '=; Max-Age=0; path=/; domain=.' + location.hostname.replace(/^www\./, '');
    });
  }

  /* ---------- Tracciamento (browser + server, con event_id comune) ---------- */
  function track(name, params, user) {
    if (!granted() || !window.fbq) return;
    var id = eid();
    try { window.fbq('track', name, params || {}, { eventID: id }); } catch (e) {}
    var fbc = cookie('_fbc');
    if (!fbc) {
      var m = location.search.match(/[?&]fbclid=([^&]+)/);
      if (m) fbc = 'fb.1.' + Date.now() + '.' + m[1];
    }
    var body = {
      event_name: name,
      event_id: id,
      event_source_url: location.href,
      custom_data: params || {},
      fbp: cookie('_fbp'),
      fbc: fbc,
      user: user || {}
    };
    try {
      fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true });
    } catch (e) {}
  }

  window.alexMeta = { track: track, hasConsent: granted };

  /* ---------- Banner ---------- */
  function css() {
    var s = document.createElement('style');
    s.textContent =
      '.ck-banner{position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:760px;margin:0 auto;background:#003459;color:#F0EDEE;border-radius:12px;padding:20px 22px;box-shadow:0 20px 50px -12px rgba(0,0,0,.45);font-family:Ubuntu,sans-serif;font-size:14px;line-height:1.5}' +
      '.ck-banner h2{font-size:16px;margin:0 0 6px;color:#fff;font-weight:700}' +
      '.ck-banner p{max-width:none;margin:0 0 14px;color:rgba(240,237,238,.88)}' +
      '.ck-banner a{color:#fff;text-decoration:underline}' +
      '.ck-actions{display:flex;gap:10px;flex-wrap:wrap}' +
      '.ck-btn{flex:1 1 140px;font:inherit;font-weight:500;padding:12px 18px;border-radius:999px;border:2px solid #F0EDEE;background:transparent;color:#F0EDEE;cursor:pointer;transition:all .2s}' +
      '.ck-btn:hover{background:rgba(240,237,238,.12)}' +
      '.ck-btn.ck-accept{background:#DF2935;border-color:#DF2935;color:#fff}' +
      '.ck-btn.ck-accept:hover{background:#c61f2b;border-color:#c61f2b}' +
      '@media(max-width:560px){.ck-banner{left:10px;right:10px;bottom:10px;padding:16px}}';
    document.head.appendChild(s);
  }

  function closeBanner() {
    var b = document.getElementById('ck-banner');
    if (b) b.parentNode.removeChild(b);
  }

  function showBanner() {
    if (document.getElementById('ck-banner')) return;
    var b = document.createElement('div');
    b.id = 'ck-banner'; b.className = 'ck-banner';
    b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Preferenze cookie');
    b.innerHTML =
      '<h2>Cookie e privacy</h2>' +
      '<p>Uso cookie tecnici per far funzionare il sito. Con il tuo consenso uso anche il Pixel di Meta per misurare le campagne pubblicitarie e capire quali contenuti funzionano. Puoi rifiutare senza conseguenze. Dettagli nella <a href="privacy-cookie-policy.html#cookie">Cookie Policy</a>.</p>' +
      '<div class="ck-actions">' +
      '<button type="button" class="ck-btn" data-ck="denied">Rifiuta</button>' +
      '<button type="button" class="ck-btn ck-accept" data-ck="granted">Accetta</button>' +
      '</div>';
    b.addEventListener('click', function (e) {
      var v = e.target && e.target.getAttribute('data-ck');
      if (!v) return;
      lsSet(v); closeBanner();
      if (v === 'granted') loadPixel(); else unloadPixel();
    });
    document.body.appendChild(b);
  }

  function addFooterLink() {
    var f = document.querySelector('.footer-legal');
    if (!f || f.querySelector('[data-cookie-settings]')) return;
    var sep = document.createElement('span'); sep.className = 'footer-legal-sep'; sep.textContent = '|';
    var a = document.createElement('a'); a.href = '#'; a.setAttribute('data-cookie-settings', ''); a.textContent = 'Preferenze cookie';
    a.addEventListener('click', function (e) { e.preventDefault(); showBanner(); });
    f.appendChild(sep); f.appendChild(a);
  }

  /* ---------- Clic WhatsApp = Contact ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="https://wa.me"]');
    if (a) track('Contact', { content_name: 'WhatsApp' });
  });

  function init() {
    css(); addFooterLink();
    var c = lsGet();
    if (c === 'granted') loadPixel();
    else if (c !== 'denied') showBanner();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
