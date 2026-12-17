// instrumentation.js (v2)
// Injected by the crawler (context.addInitScript) and later by the extension
// (content script, "world": "MAIN", run_at "document_start").
// It only COUNTS privacy-relevant API calls; it never changes what the page receives.
//
// v2 changes:
//  - every frame (top page and iframes) keeps its own counters and reports a snapshot
//    to the crawler once per second through the binding window.__ptReport, so short-lived
//    ad iframes are not lost when they remove themselves.
//  - first_api_ms only starts on "sensitive" APIs (canvas, webgl, audio, geo, beacon, media,
//    notifications); reading navigator.languages is done by nearly every page and says nothing.
(() => {
  if (window.__pt) return;

  const pt = {
    // canvas
    canvas_toDataURL: 0, canvas_toBlob: 0, canvas_getImageData: 0,
    canvas_text_draw: 0, canvas_measureText: 0, canvas_text_before_read: 0,
    // webgl
    webgl_getParameter: 0, webgl_getExtension: 0, webgl_readPixels: 0, webgl_debug_renderer: 0,
    // audio
    audio_oscillator: 0, audio_analyser: 0, audio_offline: 0,
    // device properties
    nav_hardwareConcurrency: 0, nav_deviceMemory: 0, nav_plugins: 0, nav_languages: 0, screen_reads: 0,
    // permissions
    geo_calls: 0, geo_pre_gesture: 0, notif_requests: 0, media_requests: 0,
    // storage
    ls_get: 0, ls_set: 0, ss_get: 0, ss_set: 0, cookie_writes: 0, cookie_reads: 0, idb_open: 0,
    // network from page JS
    beacon_calls: 0, beacon_bytes: 0, fetch_calls: 0, xhr_calls: 0,
    // timing (-1 = no sensitive API was called)
    first_api_ms: -1, user_gesture: 0,
  };

  const SENSITIVE = /^(canvas_|webgl_|audio_|geo_|beacon_|media_|notif_)/;
  let gesture = false;
  let textDrawn = false;
  const t0 = performance.now();

  const hit = (key, n = 1) => {
    pt[key] += n;
    if (pt.first_api_ms < 0 && SENSITIVE.test(key)) pt.first_api_ms = Math.round(performance.now() - t0);
  };

  const wrap = (proto, name, cb) => {
    try {
      if (!proto) return;
      const orig = proto[name];
      if (typeof orig !== 'function') return;
      proto[name] = function (...args) {
        try { cb.call(this, args); } catch (e) {}
        return orig.apply(this, args);
      };
    } catch (e) {}
  };

  const wrapGetter = (proto, name, cb) => {
    try {
      if (!proto) return;
      const d = Object.getOwnPropertyDescriptor(proto, name);
      if (!d || !d.get) return;
      Object.defineProperty(proto, name, {
        ...d,
        get() { try { cb(); } catch (e) {} return d.get.call(this); },
      });
    } catch (e) {}
  };

  // user gesture tracking (clicks / keys / touch). Scrolling does not count.
  ['click', 'keydown', 'touchstart', 'pointerdown'].forEach((ev) =>
    window.addEventListener(ev, () => { gesture = true; pt.user_gesture = 1; }, true));

  // ---- canvas ----
  wrap(HTMLCanvasElement.prototype, 'toDataURL', () => { hit('canvas_toDataURL'); if (textDrawn) hit('canvas_text_before_read'); });
  wrap(HTMLCanvasElement.prototype, 'toBlob', () => { hit('canvas_toBlob'); if (textDrawn) hit('canvas_text_before_read'); });
  const c2d = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  wrap(c2d, 'getImageData', () => { hit('canvas_getImageData'); if (textDrawn) hit('canvas_text_before_read'); });
  wrap(c2d, 'fillText', () => { textDrawn = true; hit('canvas_text_draw'); });
  wrap(c2d, 'strokeText', () => { textDrawn = true; hit('canvas_text_draw'); });
  wrap(c2d, 'measureText', () => hit('canvas_measureText'));

  // ---- webgl ----
  [window.WebGLRenderingContext, window.WebGL2RenderingContext].forEach((C) => {
    if (!C) return;
    wrap(C.prototype, 'getParameter', function (args) {
      hit('webgl_getParameter');
      if (args[0] === 37445 || args[0] === 37446) hit('webgl_debug_renderer'); // UNMASKED vendor/renderer
    });
    wrap(C.prototype, 'getExtension', () => hit('webgl_getExtension'));
    wrap(C.prototype, 'readPixels', () => hit('webgl_readPixels'));
  });

  // ---- audio ----
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) {
    wrap(AC.prototype, 'createOscillator', () => hit('audio_oscillator'));
    wrap(AC.prototype, 'createAnalyser', () => hit('audio_analyser'));
  }
  if (window.OfflineAudioContext) {
    const OAC = window.OfflineAudioContext;
    wrap(OAC.prototype, 'startRendering', () => hit('audio_offline'));
    wrap(OAC.prototype, 'createOscillator', () => hit('audio_oscillator'));
    wrap(OAC.prototype, 'createAnalyser', () => hit('audio_analyser'));
  }

  // ---- device properties ----
  wrapGetter(Navigator.prototype, 'hardwareConcurrency', () => hit('nav_hardwareConcurrency'));
  wrapGetter(Navigator.prototype, 'deviceMemory', () => hit('nav_deviceMemory'));
  wrapGetter(Navigator.prototype, 'plugins', () => hit('nav_plugins'));
  wrapGetter(Navigator.prototype, 'languages', () => hit('nav_languages'));
  ['width', 'height', 'colorDepth', 'pixelDepth'].forEach((p) =>
    wrapGetter(Screen.prototype, p, () => hit('screen_reads')));

  // ---- permissions ----
  const geo = () => () => { hit('geo_calls'); if (!gesture) hit('geo_pre_gesture'); };
  if (window.Geolocation) {
    wrap(Geolocation.prototype, 'getCurrentPosition', geo());
    wrap(Geolocation.prototype, 'watchPosition', geo());
  }
  if (window.Notification) {
    try {
      const orig = Notification.requestPermission;
      Notification.requestPermission = function (...a) { hit('notif_requests'); return orig.apply(this, a); };
    } catch (e) {}
  }
  if (window.MediaDevices) wrap(MediaDevices.prototype, 'getUserMedia', () => hit('media_requests'));

  // ---- storage ----
  const isLocal = (s) => { try { return s === window.localStorage; } catch (e) { return false; } };
  wrap(Storage.prototype, 'getItem', function () { hit(isLocal(this) ? 'ls_get' : 'ss_get'); });
  wrap(Storage.prototype, 'setItem', function () { hit(isLocal(this) ? 'ls_set' : 'ss_set'); });
  try {
    const d = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
    if (d && d.get && d.set) {
      Object.defineProperty(Document.prototype, 'cookie', {
        configurable: true, enumerable: d.enumerable,
        get() { try { hit('cookie_reads'); } catch (e) {} return d.get.call(this); },
        set(v) { try { hit('cookie_writes'); } catch (e) {} return d.set.call(this, v); },
      });
    }
  } catch (e) {}
  if (window.IDBFactory) wrap(IDBFactory.prototype, 'open', () => hit('idb_open'));

  // ---- network from page scripts ----
  wrap(Navigator.prototype, 'sendBeacon', function (args) {
    hit('beacon_calls');
    try {
      const d = args[1];
      if (typeof d === 'string') hit('beacon_bytes', d.length);
      else if (d && d.size) hit('beacon_bytes', d.size);
    } catch (e) {}
  });
  try {
    const of = window.fetch;
    window.fetch = function (...a) { try { hit('fetch_calls'); } catch (e) {} return of.apply(this, a); };
  } catch (e) {}
  wrap(XMLHttpRequest.prototype, 'open', () => hit('xhr_calls'));

  // ---- per-frame snapshot + periodic report ----
  const doc = Math.random().toString(36).slice(2) + Date.now().toString(36); // unique per document
  const snapshot = () => JSON.stringify({ doc, host: location.hostname, top: window.top === window, pt });
  let last = '';
  const flush = () => {
    try {
      if (typeof window.__ptReport !== 'function') return; // binding is provided by the crawler
      const s = snapshot();
      if (s === last) return;
      last = s;
      window.__ptReport(s);
    } catch (e) {}
  };
  try {
    setInterval(flush, 1000);
    ['pagehide', 'visibilitychange', 'beforeunload'].forEach((ev) => window.addEventListener(ev, flush, true));
  } catch (e) {}

  Object.defineProperty(window, '__pt', { value: pt, enumerable: false });
  Object.defineProperty(window, '__ptSnap', { value: snapshot, enumerable: false });
})();
