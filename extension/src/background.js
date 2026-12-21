import { aggregate, hasApiCalls } from './aggregate.js';
import {
  createNetworkBucket,
  recordCompletedRequest,
  recordResponseHeaders,
  summarizeNetwork,
} from './network.js';
import { buildFeatureVector, SCAN_DWELL_MS } from './features.js';
import { initDomainResolver } from './tldts-domain.js';

const ext = globalThis.browser ?? globalThis.chrome;
const STORAGE_KEY = 'pl_tab_state_v3';
const FLUSH_INTERVAL_MS = 1000;

/** @type {Map<number, { startedAt: number, seedHost: string, page: object|null, frames: Map<string, object>, netBucket: object }>} */
const tabsState = new Map();

let hydrated = false;
let hydratePromise = null;
let saveTimer = null;

void initDomainResolver();

function sanitizePageMeta(rawPage) {
  if (!rawPage || typeof rawPage !== 'object') return null;
  const toNum = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
  return {
    n_scripts: toNum(rawPage.n_scripts),
    n_inline: toNum(rawPage.n_inline),
    inline_chars: toNum(rawPage.inline_chars),
    n_iframes: toNum(rawPage.n_iframes),
    n_links: toNum(rawPage.n_links),
  };
}

function serializeState() {
  const obj = {};
  for (const [tabId, entry] of tabsState.entries()) {
    const framesObj = {};
    for (const [doc, snap] of entry.frames.entries()) {
      framesObj[doc] = snap;
    }
    obj[String(tabId)] = {
      startedAt: entry.startedAt,
      seedHost: entry.seedHost || '',
      page: entry.page || null,
      frames: framesObj,
      netBucket: entry.netBucket || createNetworkBucket(),
    };
  }
  return obj;
}

async function flushStorage() {
  saveTimer = null;
  if (!ext?.storage?.session) return;
  try {
    await ext.storage.session.set({ [STORAGE_KEY]: serializeState() });
  } catch {
    // Ignore transient storage errors.
  }
}

function scheduleSave() {
  if (saveTimer !== null) return;
  saveTimer = setTimeout(() => {
    void flushStorage();
  }, FLUSH_INTERVAL_MS);
}

async function ensureHydrated() {
  if (hydrated) return;
  if (hydratePromise) return hydratePromise;

  hydratePromise = (async () => {
    if (!ext?.storage?.session) {
      hydrated = true;
      return;
    }
    try {
      const result = await ext.storage.session.get(STORAGE_KEY);
      const raw = result && result[STORAGE_KEY];
      if (raw && typeof raw === 'object') {
        for (const [tabIdStr, entry] of Object.entries(raw)) {
          const tabId = Number(tabIdStr);
          if (!Number.isInteger(tabId) || tabId < 0 || !entry || typeof entry !== 'object') continue;
          if (tabsState.has(tabId)) continue;

          const frames = new Map();
          if (entry.frames && typeof entry.frames === 'object') {
            for (const [doc, snap] of Object.entries(entry.frames)) {
              if (snap && typeof snap === 'object') frames.set(doc, snap);
            }
          }

          const bucket =
            entry.netBucket && typeof entry.netBucket === 'object'
              ? {
                  startedAt:
                    typeof entry.netBucket.startedAt === 'number'
                      ? entry.netBucket.startedAt
                      : Date.now(),
                  seedHost:
                    typeof entry.netBucket.seedHost === 'string' ? entry.netBucket.seedHost : '',
                  finalHost:
                    typeof entry.netBucket.finalHost === 'string' ? entry.netBucket.finalHost : '',
                  reqs:
                    entry.netBucket.reqs && typeof entry.netBucket.reqs === 'object'
                      ? entry.netBucket.reqs
                      : {},
                }
              : createNetworkBucket();

          tabsState.set(tabId, {
            startedAt: typeof entry.startedAt === 'number' ? entry.startedAt : Date.now(),
            seedHost: typeof entry.seedHost === 'string' ? entry.seedHost : '',
            page: sanitizePageMeta(entry.page),
            frames,
            netBucket: bucket,
          });
        }
      }
    } catch {
      // Ignore restore errors.
    } finally {
      hydrated = true;
      hydratePromise = null;
    }
  })();

  return hydratePromise;
}

function getOrCreateTab(tabId, startedAt = Date.now(), seedHost = '') {
  let entry = tabsState.get(tabId);
  if (!entry) {
    entry = {
      startedAt,
      seedHost,
      page: null,
      frames: new Map(),
      netBucket: createNetworkBucket(),
    };
    tabsState.set(tabId, entry);
  }
  return entry;
}

function getTopHostname(framesMap, fallbackSeedHost = '') {
  let fallback = '';
  for (const snap of framesMap.values()) {
    if (!snap || typeof snap !== 'object') continue;
    const host = typeof snap.host === 'string' ? snap.host : '';
    if (snap.top && host) return host;
    if (!fallback && host) fallback = host;
  }
  return fallback || fallbackSeedHost || '';
}

ext.webNavigation.onCommitted.addListener((details) => {
  if (!details || details.frameId !== 0) return;
  const tabId = details.tabId;
  if (typeof tabId !== 'number' || tabId < 0) return;

  let seedHost = '';
  try {
    seedHost = new URL(details.url).hostname || '';
  } catch {
    seedHost = '';
  }

  const bucket = createNetworkBucket();
  bucket.seedHost = seedHost;

  tabsState.set(tabId, {
    startedAt: Date.now(),
    seedHost,
    page: null,
    frames: new Map(),
    netBucket: bucket,
  });
  scheduleSave();
});

ext.tabs.onRemoved.addListener((tabId) => {
  if (typeof tabId !== 'number') return;
  if (tabsState.delete(tabId)) {
    scheduleSave();
  }
});

if (ext?.webRequest?.onCompleted) {
  ext.webRequest.onCompleted.addListener(
    (details) => {
      if (!details || typeof details.tabId !== 'number' || details.tabId < 0) return;
      void (async () => {
        await ensureHydrated();
        const entry = getOrCreateTab(details.tabId, Date.now());
        recordCompletedRequest(entry.netBucket, details);
        scheduleSave();
      })();
    },
    { urls: ['http://*/*', 'https://*/*'] }
  );
}

if (ext?.webRequest?.onHeadersReceived) {
  ext.webRequest.onHeadersReceived.addListener(
    (details) => {
      if (!details || typeof details.tabId !== 'number' || details.tabId < 0) return;
      void (async () => {
        await ensureHydrated();
        const entry = getOrCreateTab(details.tabId, Date.now());
        recordResponseHeaders(entry.netBucket, details);
        scheduleSave();
      })();
    },
    { urls: ['http://*/*', 'https://*/*'] },
    ['responseHeaders']
  );
}

ext.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;

  if (message.type === 'frame-report') {
    const tabId = sender?.tab?.id;
    if (typeof tabId !== 'number' || tabId < 0) return false;

    const snap = message.snapshot;
    if (!snap || typeof snap.doc !== 'string' || !snap.doc) return false;

    void (async () => {
      await ensureHydrated();
      const entry = getOrCreateTab(tabId, Date.now(), snap.top ? snap.host || '' : '');
      if (snap.top && snap.host && !entry.seedHost) {
        entry.seedHost = snap.host;
      }
      entry.frames.set(snap.doc, snap);
      scheduleSave();
    })();
    return false;
  }

  if (message.type === 'set-page-meta') {
    const tabId = sender?.tab?.id;
    if (typeof tabId !== 'number' || tabId < 0) return false;
    const sanitized = sanitizePageMeta(message.page);
    if (!sanitized) return false;

    void (async () => {
      await ensureHydrated();
      const entry = getOrCreateTab(tabId, Date.now());
      entry.page = sanitized;
      scheduleSave();
    })();
    return false;
  }

  if (message.type === 'get-tab-data') {
    const tabId = typeof message.tabId === 'number' ? message.tabId : null;
    void (async () => {
      await ensureHydrated();
      if (tabId === null || !tabsState.has(tabId)) {
        sendResponse({ ok: true, data: null });
        return;
      }

      const entry = tabsState.get(tabId);
      const { pt, frames } = aggregate(entry.frames);
      const hostname = getTopHostname(entry.frames, entry.seedHost);
      const now = Date.now();
      const elapsedMs = Math.max(0, now - entry.startedAt);
      const netSummary = summarizeNetwork(entry.netBucket, {
        seedHost: entry.seedHost,
        finalHost: entry.netBucket?.finalHost || hostname,
      });

      const featureBundle = buildFeatureVector({
        seedHost: entry.seedHost,
        hostname,
        finalHost: entry.netBucket?.finalHost || hostname,
        framesMap: entry.frames,
        pt,
        net: netSummary.net,
        page: entry.page,
        startedAt: entry.startedAt,
        now,
        dwellMs: SCAN_DWELL_MS,
      });

      sendResponse({
        ok: true,
        data: {
          hostname,
          frames,
          elapsedMs,
          hasApiCalls: hasApiCalls(pt),
          pt,
          net: netSummary.net,
          firstPartyDomains: netSummary.firstPartyDomains,
          timing: featureBundle.timing,
          features: featureBundle.features,
          featureCount56: featureBundle.featureVector56.length,
          featureCount46: featureBundle.featureVector46.length,
          featureVector56: featureBundle.featureVector56,
        },
      });
    })();
    return true;
  }

  if (message.type === 'get-scan-payload') {
    const tabId = typeof message.tabId === 'number' ? message.tabId : null;
    void (async () => {
      await ensureHydrated();
      if (tabId === null || !tabsState.has(tabId)) {
        sendResponse({ ok: false, error: 'No scan data captured for this tab.' });
        return;
      }

      const entry = tabsState.get(tabId);
      const { pt, frames } = aggregate(entry.frames);
      const hostname = getTopHostname(entry.frames, entry.seedHost);
      const now = Date.now();
      const netSummary = summarizeNetwork(entry.netBucket, {
        seedHost: entry.seedHost,
        finalHost: entry.netBucket?.finalHost || hostname,
      });

      const bundle = buildFeatureVector({
        seedHost: entry.seedHost,
        hostname,
        finalHost: entry.netBucket?.finalHost || hostname,
        framesMap: entry.frames,
        pt,
        net: netSummary.net,
        page: entry.page,
        startedAt: entry.startedAt,
        now,
        dwellMs: SCAN_DWELL_MS,
      });

      sendResponse({
        ok: true,
        payload: {
          hostname: bundle.hostname,
          finalDomain: bundle.finalDomain,
          elapsedMs: bundle.timing.elapsedMs,
          dwellMs: bundle.timing.dwellMs,
          timingReady: bundle.timing.ready,
          frames,
          features: bundle.features,
          featureVector56: bundle.featureVector56,
          columns56: bundle.columns56,
        },
      });
    })();
    return true;
  }

  return false;
});