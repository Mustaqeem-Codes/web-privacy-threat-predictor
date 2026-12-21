export const GROUP_A_COUNTERS = Object.freeze([
  'canvas_toDataURL',
  'canvas_getImageData',
  'canvas_text_draw',
  'canvas_measureText',
  'canvas_text_before_read',
  'webgl_getParameter',
  'webgl_getExtension',
  'webgl_readPixels',
  'webgl_debug_renderer',
  'audio_oscillator',
  'audio_analyser',
  'audio_offline',
  'nav_hardwareConcurrency',
  'nav_deviceMemory',
  'nav_plugins',
  'nav_languages',
  'screen_reads',
  'geo_calls',
  'notif_requests',
  'ls_get',
  'ls_set',
  'ss_get',
  'ss_set',
  'cookie_writes',
  'cookie_reads',
  'idb_open',
  'beacon_calls',
  'beacon_bytes',
  'fetch_calls',
  'xhr_calls',
]);

export const EXTRA_COUNTERS = Object.freeze([
  'canvas_toBlob',
  'media_requests',
  'geo_pre_gesture',
  'user_gesture',
]);

const ALL_KEYS = Object.freeze([...GROUP_A_COUNTERS, ...EXTRA_COUNTERS]);

export function hasApiCalls(pt) {
  return Boolean(pt && typeof pt.first_api_ms === 'number' && pt.first_api_ms >= 0);
}

function normalizeSnapshot(snap) {
  if (!snap || typeof snap !== 'object') return null;
  const doc = typeof snap.doc === 'string' && snap.doc ? snap.doc : snap.docId;
  if (typeof doc !== 'string' || !doc) return null;

  const host = typeof snap.host === 'string' ? snap.host : (typeof snap.hostname === 'string' ? snap.hostname : '');
  const srcPt = snap.pt && typeof snap.pt === 'object' ? snap.pt : (snap.counters && typeof snap.counters === 'object' ? snap.counters : {});

  const pt = {};
  for (const key of ALL_KEYS) {
    const v = srcPt[key];
    pt[key] = typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0;
  }

  const rawFirst = typeof srcPt.first_api_ms === 'number' ? srcPt.first_api_ms : snap.first_api_ms;
  pt.first_api_ms = typeof rawFirst === 'number' && Number.isFinite(rawFirst) && rawFirst >= 0 ? rawFirst : -1;

  const rawGesture = typeof srcPt.user_gesture === 'number' ? srcPt.user_gesture : snap.user_gesture;
  pt.user_gesture = typeof rawGesture === 'number' && Number.isFinite(rawGesture) && rawGesture > 0 ? 1 : 0;

  return { doc, host, top: Boolean(snap.top), pt };
}

export function aggregate(snapshots) {
  const iterable = snapshots instanceof Map ? Array.from(snapshots.values()) : Array.isArray(snapshots) ? snapshots : [];
  const total = {};
  for (const key of ALL_KEYS) {
    total[key] = 0;
  }

  let first = -1;
  let gesture = 0;
  let nFrames = 0;

  for (const raw of iterable) {
    const s = normalizeSnapshot(raw);
    if (!s) continue;
    nFrames += 1;

    const p = s.pt;
    if (p.first_api_ms >= 0 && (first < 0 || p.first_api_ms < first)) {
      first = p.first_api_ms;
    }
    if (p.user_gesture > gesture) {
      gesture = p.user_gesture;
    }
    for (const key of ALL_KEYS) {
      total[key] += p[key];
    }
  }

  total.first_api_ms = first;
  total.user_gesture = gesture;

  return {
    pt: total,
    frames: { n: nFrames },
  };
}
