const ext = globalThis.browser ?? globalThis.chrome;

export const DEFAULT_API_BASE_URL = 'http://127.0.0.1:5000';
export const DEFAULT_WEB_BASE_URL = 'http://localhost:5173';
export const AUTH_STORAGE_KEY = 'pl_ext_auth_v1';

export class ExtensionApiError extends Error {
  constructor({ status = 0, code = 'INTERNAL_ERROR', message = 'Request failed.' }) {
    super(message);
    this.name = 'ExtensionApiError';
    this.status = status;
    this.code = code;
  }
}

export function normalizeBaseUrl(url, fallback = DEFAULT_API_BASE_URL) {
  const raw = typeof url === 'string' && url.trim() ? url.trim() : fallback;
  return raw.replace(/\/+$/, '');
}

export async function getStoredAuth() {
  if (!ext?.storage?.local) return { token: '', user: null, apiBaseUrl: DEFAULT_API_BASE_URL };
  const data = await ext.storage.local.get(AUTH_STORAGE_KEY);
  const saved = data && data[AUTH_STORAGE_KEY];
  if (!saved || typeof saved !== 'object') {
    return { token: '', user: null, apiBaseUrl: DEFAULT_API_BASE_URL };
  }
  return {
    token: typeof saved.token === 'string' ? saved.token : '',
    user: saved.user && typeof saved.user === 'object' ? saved.user : null,
    apiBaseUrl: normalizeBaseUrl(saved.apiBaseUrl),
  };
}

export async function setStoredAuth({ token, user, apiBaseUrl }) {
  if (!ext?.storage?.local) return;
  const current = await getStoredAuth();
  const next = {
    token: typeof token === 'string' ? token : current.token,
    user: user !== undefined ? user : current.user,
    apiBaseUrl: normalizeBaseUrl(apiBaseUrl || current.apiBaseUrl),
  };
  await ext.storage.local.set({ [AUTH_STORAGE_KEY]: next });
}

export async function clearStoredAuth() {
  if (!ext?.storage?.local) return;
  const current = await getStoredAuth();
  await ext.storage.local.set({
    [AUTH_STORAGE_KEY]: {
      token: '',
      user: null,
      apiBaseUrl: current.apiBaseUrl,
    },
  });
}

async function apiRequest(baseUrl, path, { method = 'GET', token = '', body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${normalizeBaseUrl(baseUrl)}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ExtensionApiError({
      status: 0,
      code: 'NETWORK',
      message: "Can't reach the PrivacyLens server. Check that it is running on 127.0.0.1:5000.",
    });
  }

  let payload = null;
  const ct = response.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const errObj = payload && typeof payload === 'object' && payload.error ? payload.error : {};
    throw new ExtensionApiError({
      status: response.status,
      code: errObj.code || (response.status === 401 ? 'UNAUTHORIZED' : 'SERVER_ERROR'),
      message: errObj.message || `Request failed (${response.status}).`,
    });
  }

  return payload;
}

export async function loginExtension(email, password, apiBaseUrl = DEFAULT_API_BASE_URL) {
  const res = await apiRequest(apiBaseUrl, '/api/auth/login', {
    method: 'POST',
    body: { email: String(email || '').trim(), password: String(password || '') },
  });
  if (!res || typeof res.token !== 'string' || !res.token) {
    throw new ExtensionApiError({
      status: 500,
      code: 'INVALID_TOKEN',
      message: 'Server did not return a valid session token.',
    });
  }
  await setStoredAuth({
    token: res.token,
    user: res.user || null,
    apiBaseUrl,
  });
  return { token: res.token, user: res.user || null };
}

export async function verifySession(token, apiBaseUrl = DEFAULT_API_BASE_URL) {
  return apiRequest(apiBaseUrl, '/api/auth/me', { method: 'GET', token });
}

export async function submitScanPayload(scanPayload, token, apiBaseUrl = DEFAULT_API_BASE_URL) {
  return apiRequest(apiBaseUrl, '/api/scan', {
    method: 'POST',
    token,
    body: scanPayload,
  });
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
