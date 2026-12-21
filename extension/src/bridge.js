(() => {
  'use strict';

  const ext = globalThis.browser ?? globalThis.chrome;

  const COUNTER_KEYS = [
    'canvas_toDataURL', 'canvas_toBlob', 'canvas_getImageData',
    'canvas_text_draw', 'canvas_measureText', 'canvas_text_before_read',
    'webgl_getParameter', 'webgl_getExtension', 'webgl_readPixels', 'webgl_debug_renderer',
    'audio_oscillator', 'audio_analyser', 'audio_offline',
    'nav_hardwareConcurrency', 'nav_deviceMemory', 'nav_plugins', 'nav_languages', 'screen_reads',
    'geo_calls', 'geo_pre_gesture', 'notif_requests', 'media_requests',
    'ls_get', 'ls_set', 'ss_get', 'ss_set', 'cookie_writes', 'cookie_reads', 'idb_open',
    'beacon_calls', 'beacon_bytes', 'fetch_calls', 'xhr_calls',
    'first_api_ms', 'user_gesture',
  ];

  function sanitizeSnapshot(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const doc = typeof raw.doc === 'string' && raw.doc ? raw.doc.slice(0, 128) : '';
    if (!doc) return null;

    const srcPt = raw.pt && typeof raw.pt === 'object' ? raw.pt : {};
    const pt = {};
    for (const key of COUNTER_KEYS) {
      const v = srcPt[key];
      if (key === 'first_api_ms') {
        pt[key] = typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : -1;
      } else if (key === 'user_gesture') {
        pt[key] = typeof v === 'number' && Number.isFinite(v) && v > 0 ? 1 : 0;
      } else {
        pt[key] = typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0;
      }
    }

    return {
      doc,
      host: typeof raw.host === 'string' ? raw.host.slice(0, 255) : '',
      top: Boolean(raw.top),
      pt,
    };
  }

  window.addEventListener('pl-report', (event) => {
    const detail = event && event.detail;
    if (typeof detail !== 'string') return;

    let parsed;
    try {
      parsed = JSON.parse(detail);
    } catch {
      return;
    }

    const snapshot = sanitizeSnapshot(parsed);
    if (!snapshot || !ext?.runtime?.sendMessage) return;

    try {
      const res = ext.runtime.sendMessage({ type: 'frame-report', snapshot });
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Extension context invalidated after reload; ignore silently.
    }
  });
})();
