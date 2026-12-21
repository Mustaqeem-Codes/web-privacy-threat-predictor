import { GROUP_A_COUNTERS, hasApiCalls } from './aggregate.js';
import { NET_FEATURE_KEYS } from './network.js';
import { registrableDomain } from './tldts-domain.js';

export const SCAN_DWELL_MS = 15000;

export const TP_FEATURE_KEYS = Object.freeze([
  'tp_canvas_reads',
  'tp_canvas_text',
  'tp_measureText',
  'tp_webgl_debug',
  'tp_audio',
  'tp_beacon_calls',
  'tp_storage_ops',
]);

export const FRAME_FEATURE_KEYS = Object.freeze([
  'frames_n',
  'frames_third',
]);

export const PAGE_FEATURE_KEYS = Object.freeze([
  'page_n_scripts',
  'page_n_inline',
  'page_inline_chars',
  'page_n_iframes',
  'page_n_links',
  'page_inline_ratio',
]);

export const FEATURE_COLUMNS_NO_NET_46 = Object.freeze([
  ...GROUP_A_COUNTERS,
  'has_api_calls',
  ...TP_FEATURE_KEYS,
  ...FRAME_FEATURE_KEYS,
  ...PAGE_FEATURE_KEYS,
]);

export const FEATURE_COLUMNS_ALL_56 = Object.freeze([
  ...FEATURE_COLUMNS_NO_NET_46,
  ...NET_FEATURE_KEYS,
]);

function finiteOrZero(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

function normalizeFrameSnapshot(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const doc = typeof raw.doc === 'string' && raw.doc ? raw.doc : raw.docId;
  if (typeof doc !== 'string' || !doc) return null;

  const host =
    typeof raw.host === 'string'
      ? raw.host
      : typeof raw.hostname === 'string'
        ? raw.hostname
        : '';

  const pt =
    raw.pt && typeof raw.pt === 'object'
      ? raw.pt
      : raw.counters && typeof raw.counters === 'object'
        ? raw.counters
        : {};

  return {
    doc,
    host,
    top: Boolean(raw.top),
    pt,
  };
}

export function computeThirdPartyFrameSummary(framesMap, firstPartyDomains) {
  const fpSet = new Set(Array.isArray(firstPartyDomains) ? firstPartyDomains.filter(Boolean) : []);
  const iterable =
    framesMap instanceof Map
      ? Array.from(framesMap.values())
      : Array.isArray(framesMap)
        ? framesMap
        : [];

  const tp = {
    tp_canvas_reads: 0,
    tp_canvas_text: 0,
    tp_measureText: 0,
    tp_webgl_debug: 0,
    tp_audio: 0,
    tp_beacon_calls: 0,
    tp_storage_ops: 0,
  };

  let framesN = 0;
  let framesThird = 0;

  for (const raw of iterable) {
    const snap = normalizeFrameSnapshot(raw);
    if (!snap) continue;
    framesN += 1;

    const reg = snap.host ? registrableDomain(snap.host) : null;
    const isThird = Boolean(snap.host) && Boolean(reg) && !fpSet.has(reg);
    if (!isThird) continue;

    framesThird += 1;
    const p = snap.pt;

    tp.tp_canvas_reads +=
      finiteOrZero(p.canvas_toDataURL) +
      finiteOrZero(p.canvas_toBlob) +
      finiteOrZero(p.canvas_getImageData);
    tp.tp_canvas_text += finiteOrZero(p.canvas_text_draw);
    tp.tp_measureText += finiteOrZero(p.canvas_measureText);
    tp.tp_webgl_debug += finiteOrZero(p.webgl_debug_renderer);
    tp.tp_audio +=
      finiteOrZero(p.audio_oscillator) +
      finiteOrZero(p.audio_analyser) +
      finiteOrZero(p.audio_offline);
    tp.tp_beacon_calls += finiteOrZero(p.beacon_calls);
    tp.tp_storage_ops +=
      finiteOrZero(p.ls_get) +
      finiteOrZero(p.ls_set) +
      finiteOrZero(p.cookie_writes);
  }

  return {
    tp,
    frames: {
      n: framesN,
      third: framesThird,
    },
  };
}

export function buildPageFeatures(rawPage = {}) {
  const nScripts = finiteOrZero(rawPage?.n_scripts);
  const nInline = finiteOrZero(rawPage?.n_inline);
  const inlineChars = finiteOrZero(rawPage?.inline_chars);
  const nIframes = finiteOrZero(rawPage?.n_iframes);
  const nLinks = finiteOrZero(rawPage?.n_links);
  const inlineRatio = nScripts > 0 ? nInline / Math.max(nScripts, 1) : 0;

  return {
    page_n_scripts: nScripts,
    page_n_inline: nInline,
    page_inline_chars: inlineChars,
    page_n_iframes: nIframes,
    page_n_links: nLinks,
    page_inline_ratio: Number.isFinite(inlineRatio) ? inlineRatio : 0,
  };
}

export function buildScanTiming(startedAt, now = Date.now(), dwellMs = SCAN_DWELL_MS) {
  const start = typeof startedAt === 'number' && Number.isFinite(startedAt) ? startedAt : now;
  const elapsedMs = Math.max(0, now - start);
  const targetMs = Math.max(1000, Number.isFinite(dwellMs) ? dwellMs : SCAN_DWELL_MS);
  const remainingMs = Math.max(0, targetMs - elapsedMs);
  const ready = elapsedMs >= targetMs;

  return {
    startedAt: start,
    dwellMs: targetMs,
    elapsedMs,
    remainingMs,
    ready,
    phase: ready ? 'ready' : 'collecting',
  };
}

export function buildFeatureVector({
  seedHost = '',
  hostname = '',
  finalHost = '',
  framesMap,
  pt = {},
  net = {},
  page = null,
  startedAt = Date.now(),
  now = Date.now(),
  dwellMs = SCAN_DWELL_MS,
}) {
  const effectiveSeed = seedHost || hostname || '';
  const effectiveFinal = finalHost || hostname || effectiveSeed;

  const fpSet = new Set(
    [registrableDomain(effectiveSeed), registrableDomain(effectiveFinal)].filter(Boolean)
  );

  const { tp, frames } = computeThirdPartyFrameSummary(framesMap, Array.from(fpSet));
  const pageFeatures = buildPageFeatures(page);

  const netReqTotal = finiteOrZero(net?.req_total);
  const netReqThird = finiteOrZero(net?.req_third);
  const netFeatures = {
    net_req_total: netReqTotal,
    net_req_third: netReqThird,
    net_post_third: finiteOrZero(net?.post_third),
    net_post_bytes_third: finiteOrZero(net?.post_bytes_third),
    net_pixel_req: finiteOrZero(net?.pixel_req),
    net_script_req: finiteOrZero(net?.script_req),
    net_script_req_third: finiteOrZero(net?.script_req_third),
    net_img_req_third: finiteOrZero(net?.img_req_third),
    net_unique_third: finiteOrZero(net?.unique_third),
    net_third_ratio:
      typeof net?.third_ratio === 'number' && Number.isFinite(net.third_ratio)
        ? net.third_ratio
        : netReqTotal > 0
          ? netReqThird / Math.max(netReqTotal, 1)
          : 0,
  };

  const features = {};
  for (const key of GROUP_A_COUNTERS) {
    features[key] = finiteOrZero(pt?.[key]);
  }
  features.has_api_calls = hasApiCalls(pt) ? 1 : 0;
  Object.assign(features, tp);
  features.frames_n = frames.n;
  features.frames_third = frames.third;
  Object.assign(features, pageFeatures);
  Object.assign(features, netFeatures);

  const featureVector56 = FEATURE_COLUMNS_ALL_56.map((col) => features[col] ?? 0);
  const featureVector46 = FEATURE_COLUMNS_NO_NET_46.map((col) => features[col] ?? 0);
  const timing = buildScanTiming(startedAt, now, dwellMs);

  return {
    hostname: hostname || effectiveFinal || effectiveSeed || '',
    finalDomain: registrableDomain(effectiveFinal) || '',
    firstPartyDomains: Array.from(fpSet),
    frames,
    timing,
    features,
    featureVector56,
    featureVector46,
    columns56: FEATURE_COLUMNS_ALL_56,
    columns46: FEATURE_COLUMNS_NO_NET_46,
  };
}
