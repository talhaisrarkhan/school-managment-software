/// The JavaScript the app adds to every page of the Taleem360 website.
///
/// Embedded web views cannot do everything a browser does: Android and iOS cannot save a download (least of all a
/// `blob:` file the page built itself, such as a CSV export) and do not show a print dialog. The script hands those
/// jobs to the app through the [bridgeChannel] JavaScript channel:
///   {type: 'file', name, mime, data}   – a file to save (data is base64); the app saves it and offers to open/share it
///   {type: 'print'}                    – window.print(); the app opens the system print dialog
///   {type: 'error', message}           – a download that failed inside the page
///   {type: 'settings'}                 – the "App settings" link on the sign-in page (server address)
///
/// Server files (anything under /api/) opened in a new tab or with window.open are saved the same way, and the app
/// calls `window.__taleem360Save(url)` for downloads the engine itself reports. On every system the page also gets the browser keys a
/// window without a menu bar lacks: F5 / Ctrl+R reload, Alt+← / Alt+→ back and forward, Ctrl + / − / 0 zoom.
///
/// Downloads are fetched by the page itself, so the sign-in cookie goes with them.
library;

const bridgeChannel = 'Taleem360App';

const bridgeScript = r'''
(() => {
  if (window.__taleem360App) return;
  window.__taleem360App = true;
  const send = (msg) => { try { Taleem360App.postMessage(JSON.stringify(msg)); } catch (e) { console.error(e); } };

  const nameFrom = (a, res, url) => {
    if (a && a.getAttribute('download')) return a.getAttribute('download');
    const cd = res && res.headers.get('content-disposition') || '';
    const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
    if (m) { try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } }
    try { const p = new URL(url, location.href).pathname.split('/').pop(); if (p) return decodeURIComponent(p); } catch (e) { /* ignore */ }
    return 'download';
  };

  const save = async (url, a) => {
    try {
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error('Download failed (' + res.status + ')');
      const blob = await res.blob();
      const data = await new Promise((ok, fail) => {
        const r = new FileReader();
        r.onload = () => ok(String(r.result).split(',')[1] || '');
        r.onerror = () => fail(r.error);
        r.readAsDataURL(blob);
      });
      send({ type: 'file', name: nameFrom(a, res, url), mime: blob.type || 'application/octet-stream', data });
    } catch (e) {
      send({ type: 'error', message: String(e && e.message || e) });
    }
  };

  // a file from this server (documents, images, PDF reports live under /api/) rather than a page of the website
  const isServerFile = (url) => {
    try { const u = new URL(url, location.href); return u.origin === location.origin && u.pathname.startsWith('/api/'); } catch (e) { return false; }
  };
  const isDownload = (a) => {
    const href = a.getAttribute('href') || '';
    return a.hasAttribute('download') || href.startsWith('blob:') || href.startsWith('data:') || /[?&]download=1\b/.test(href)
      || (a.target === '_blank' && isServerFile(a.href));
  };

  // capture phase: runs before the page's own handlers and also sees links that a script creates, clicks and removes
  document.addEventListener('click', (ev) => {
    const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a || !isDownload(a)) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    save(a.href, a);
  }, true);

  // a link a script clicks without ever adding it to the page never reaches the listener above
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.isConnected && this.href && isDownload(this)) return void save(this.href, this);
    return click.call(this);
  };

  // links to download the app make no sense inside the app
  const style = document.createElement('style');
  style.textContent = 'a[href="/download"],a[href$="//' + location.host + '/download"]{display:none!important}';
  (document.head || document.documentElement).appendChild(style);

  window.__taleem360Save = (url) => save(url, null);
  // window.open of a server file (some engines report no new window at all): save it the same way
  const open = window.open;
  window.open = function (url, ...rest) {
    if (url && isServerFile(String(url))) { save(String(url), null); return null; }
    return open.call(this, url, ...rest);
  };
  window.print = () => send({ type: 'print' });

  // keys a browser has and an app window lacks; the zoom is remembered between launches
  const ZOOM_KEY = 'taleem360-app-zoom';
  const applyZoom = (z) => { document.documentElement.style.zoom = z === 1 ? '' : String(z); try { localStorage.setItem(ZOOM_KEY, String(z)); } catch (e) { /* private mode */ } };
  let zoom = Number((() => { try { return localStorage.getItem(ZOOM_KEY); } catch (e) { return null; } })()) || 1;
  if (zoom !== 1) applyZoom(zoom);
  document.addEventListener('keydown', (ev) => {
    const ctrl = ev.ctrlKey || ev.metaKey;
    let done = true;
    if (ev.key === 'F5' || (ctrl && (ev.key === 'r' || ev.key === 'R'))) location.reload();
    else if (ev.altKey && ev.key === 'ArrowLeft') history.back();
    else if (ev.altKey && ev.key === 'ArrowRight') history.forward();
    else if (ctrl && (ev.key === '=' || ev.key === '+')) applyZoom(zoom = Math.min(2, Math.round((zoom + 0.1) * 10) / 10));
    else if (ctrl && ev.key === '-') applyZoom(zoom = Math.max(0.5, Math.round((zoom - 0.1) * 10) / 10));
    else if (ctrl && ev.key === '0') applyZoom(zoom = 1);
    else done = false;
    if (done) ev.preventDefault();
  }, true);

  // "App settings" on the sign-in page: the only place a user needs to change the server address
  const LINK_ID = 'taleem360-app-settings';
  const showLink = () => {
    const onLogin = location.pathname === '/login' || location.pathname.startsWith('/platform/login');
    const el = document.getElementById(LINK_ID);
    if (!onLogin) { if (el) el.remove(); return; }
    if (el || !document.body) return;
    const a = document.createElement('button');
    a.id = LINK_ID;
    a.type = 'button';
    a.textContent = 'App settings · ' + location.host;
    a.style.cssText = 'position:fixed;right:14px;bottom:12px;z-index:2147483000;padding:6px 12px;border-radius:999px;border:1px solid rgba(0,0,0,.12);background:rgba(255,255,255,.92);font:500 12.5px system-ui,sans-serif;color:#555;cursor:pointer';
    a.addEventListener('click', () => send({ type: 'settings' }));
    document.body.appendChild(a);
  };
  for (const m of ['pushState', 'replaceState']) {
    const orig = history[m];
    history[m] = function (...args) { const r = orig.apply(this, args); setTimeout(showLink, 0); return r; };
  }
  window.addEventListener('popstate', () => setTimeout(showLink, 0));
  showLink();
})();
''';
