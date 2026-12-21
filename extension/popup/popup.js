import { GROUP_A_COUNTERS, EXTRA_COUNTERS } from '../src/aggregate.js';
import { NET_FEATURE_KEYS } from '../src/network.js';
import {
  DEFAULT_API_BASE_URL,
  DEFAULT_WEB_BASE_URL,
  getStoredAuth,
  clearStoredAuth,
  loginExtension,
  submitScanPayload,
} from '../src/api.js';

const ext = globalThis.browser ?? globalThis.chrome;

const logoutBtn = document.getElementById('logout-btn');
const authSummary = document.getElementById('auth-summary');
const loginPanel = document.getElementById('login-panel');
const loginForm = document.getElementById('login-form');
const apiBaseInput = document.getElementById('api-base');
const emailInput = document.getElementById('login-email');
const passwordInput = document.getElementById('login-password');
const loginSubmit = document.getElementById('login-submit');

const ringWrap = document.getElementById('ring-wrap');
const ringLabel = document.getElementById('ring-label');
const ringSub = document.getElementById('ring-sub');
const reloadTabBtn = document.getElementById('reload-tab-btn');

const statusEl = document.getElementById('status');
const verdictCard = document.getElementById('verdict-card');
const verdictLabel = document.getElementById('verdict-label');
const verdictConfidence = document.getElementById('verdict-confidence');
const verdictHost = document.getElementById('verdict-host');
const verdictExplanation = document.getElementById('verdict-explanation');
const verdictSignals = document.getElementById('verdict-signals');
const guestSaveNote = document.getElementById('guest-save-note');
const dashboardLink = document.getElementById('dashboard-link');
const signupLink = document.getElementById('signup-link');
const historyLink = document.getElementById('history-link');

const summaryEl = document.getElementById('summary');
const scanBtn = document.getElementById('scan-btn');
const netSection = document.getElementById('net-section');
const netBody = document.getElementById('net-body');
const groupASection = document.getElementById('group-a');
const groupABody = document.getElementById('group-a-body');
const extraDetails = document.getElementById('extra-details');
const extraBody = document.getElementById('extra-body');

const metaHost = document.getElementById('meta-host');
const metaFrames = document.getElementById('meta-frames');
const metaElapsed = document.getElementById('meta-elapsed');
const metaScanWindow = document.getElementById('meta-scan-window');
const metaVectorCounts = document.getElementById('meta-vector-counts');

let authState = { token: '', user: null, apiBaseUrl: DEFAULT_API_BASE_URL };
let activeTabId = null;
let activeTabScannable = false;
let isScanning = false;
let errorSticky = false;
let statusHoldUntil = 0;

function safeWebUrl(path) {
  const base = (DEFAULT_WEB_BASE_URL || 'http://localhost:5173').replace(/\/+$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

function isScannableUrl(url) {
  if (typeof url !== 'string' || !url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

signupLink.href = safeWebUrl('/signup');
historyLink.href = safeWebUrl('/dashboard');
dashboardLink.href = safeWebUrl('/dashboard');

function setRing(state, label, sub) {
  ringWrap.dataset.state = state;
  ringWrap.className = `popup__ring popup__ring--${state}`;
  ringLabel.textContent = label;
  ringSub.textContent = sub;
}

function setStatus(text, isError = false, holdMs = 0) {
  errorSticky = Boolean(isError);
  statusHoldUntil = holdMs > 0 ? Date.now() + holdMs : 0;
  statusEl.textContent = text;
  statusEl.classList.toggle('popup__status--error', errorSticky);
  statusEl.hidden = false;
}

function clearStatusIfAllowed() {
  if (errorSticky || Date.now() < statusHoldUntil) return;
  statusEl.hidden = true;
}

function clampSentences(text, maxSentences = 3) {
  const clean = String(text || '').trim();
  if (!clean) return 'Verdict recorded. Open the dashboard for score breakdown and feedback.';
  const parts = clean.match(/[^.!?]+[.!?]?/g) || [clean];
  return parts.slice(0, maxSentences).join(' ').trim();
}

function renderSignals(scanResponse) {
  verdictSignals.textContent = '';
  const rawSignals =
    scanResponse?.signals ||
    scanResponse?.scan?.signals ||
    scanResponse?.reasons ||
    scanResponse?.scan?.reasons ||
    [];
  if (!Array.isArray(rawSignals) || rawSignals.length === 0) {
    verdictSignals.hidden = true;
    return;
  }
  for (const item of rawSignals.slice(0, 5)) {
    const signal = typeof item === 'string' ? item : item?.label || item?.name || item?.feature || '';
    const text = typeof signal === 'string' ? signal.replace(/_/g, ' ') : '';
    if (!text) continue;
    const li = document.createElement('li');
    li.className = 'popup__chip';
    li.textContent = text;
    verdictSignals.appendChild(li);
  }
  verdictSignals.hidden = verdictSignals.children.length === 0;
}

function renderTable(tbody, keys, values, prefix = '') {
  tbody.textContent = '';
  for (const key of keys) {
    const rawKey = prefix ? key.replace(prefix, '') : key;
    const val = values && typeof values[rawKey] === 'number' ? values[rawKey] : 0;
    const formatted = key === 'net_third_ratio' ? val.toFixed(3) : String(val);

    const tr = document.createElement('tr');
    const tdKey = document.createElement('td');
    tdKey.textContent = key;

    const tdVal = document.createElement('td');
    tdVal.textContent = formatted;
    if (val === 0) tdVal.className = 'popup__zero';

    tr.append(tdKey, tdVal);
    tbody.appendChild(tr);
  }
}

function syncAuthUi() {
  const authed = Boolean(authState.token);
  loginPanel.hidden = authed;
  logoutBtn.hidden = !authed;
  scanBtn.textContent = isScanning ? 'Scanning...' : 'Scan current site';
  authSummary.textContent = authed
    ? authState.user?.email || 'Signed in'
    : 'Guest';
  // Guests can scan too; auth only controls history saving.
  scanBtn.disabled = isScanning || activeTabId === null || !activeTabScannable;
}

function renderVerdict(scanResponse, fallbackHost, isGuestScan = false) {
  const scan = scanResponse?.scan && typeof scanResponse.scan === 'object'
    ? scanResponse.scan
    : scanResponse;
  const verdict = String(scan?.verdict || 'unknown').toLowerCase();
  const confidence = typeof scan?.confidence === 'number'
    ? `${Math.round(scan.confidence * 100)}%`
    : '';
  const scanId = scan?.scanId || scan?.id || scan?._id || '';
  const host = scan?.hostname || fallbackHost || '';
  const saved = scanResponse?.saved !== false && scan?.saved !== false && !isGuestScan;

  verdictLabel.textContent = verdict;
  verdictLabel.className = `popup__badge popup__badge--${verdict}`;
  verdictConfidence.textContent = confidence ? `Confidence: ${confidence}` : '';
  verdictHost.textContent = host;
  verdictExplanation.textContent = clampSentences(
    scan?.explanation || scanResponse?.explanation,
    3
  );
  renderSignals(scanResponse);
  guestSaveNote.hidden = saved;

  if (scanId && saved) {
    dashboardLink.href = safeWebUrl(`/scan/${encodeURIComponent(String(scanId))}`);
    dashboardLink.textContent = 'Open scan in dashboard';
    dashboardLink.hidden = false;
  } else if (saved && authState.token) {
    dashboardLink.href = safeWebUrl('/dashboard');
    dashboardLink.textContent = 'Open dashboard';
    dashboardLink.hidden = false;
  } else {
    dashboardLink.hidden = true;
  }
  verdictCard.hidden = false;

  if (verdict === 'safe' || verdict === 'suspicious' || verdict === 'threat') {
    setRing(verdict, verdict.toUpperCase(), confidence || host || 'Done');
  }
}

async function refresh() {
  try {
    authState = await getStoredAuth();
    if (apiBaseInput && !apiBaseInput.value) {
      apiBaseInput.value = authState.apiBaseUrl || DEFAULT_API_BASE_URL;
    }

    const tabs = await ext.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];
    activeTabId = tab && typeof tab.id === 'number' ? tab.id : null;
    const urlScannable = isScannableUrl(tab?.url);

    if (activeTabId === null || !urlScannable) {
      activeTabScannable = false;
      syncAuthUi();
      summaryEl.hidden = true;
      netSection.hidden = true;
      groupASection.hidden = true;
      extraDetails.hidden = true;
      reloadTabBtn.hidden = true;
      metaHost.textContent = 'Browser page';
      setRing('idle', 'IDLE', 'No site');
      if (!errorSticky && Date.now() >= statusHoldUntil) {
        setStatus('Browser pages cannot be scanned. Open any website to check its privacy.');
      }
      return;
    }

    const res = await ext.runtime.sendMessage({ type: 'get-tab-data', tabId: activeTabId });
    if (!res || !res.ok || !res.data) {
      activeTabScannable = false;
      syncAuthUi();
      summaryEl.hidden = true;
      netSection.hidden = true;
      groupASection.hidden = true;
      extraDetails.hidden = true;
      reloadTabBtn.hidden = false;
      metaHost.textContent = 'Unavailable';
      setRing('idle', 'N/A', 'Reload');
      if (!errorSticky && Date.now() >= statusHoldUntil) {
        setStatus(
          'Sorry, we could not scan this page yet. Reload the tab to start a fresh scan.'
        );
      }
      return;
    }

    const {
      hostname,
      frames,
      elapsedMs,
      pt,
      net,
      timing,
      featureCount56,
      featureCount46,
    } = res.data;

    const frameCount = Number(frames?.n ?? 0);
    activeTabScannable = frameCount > 0;
    syncAuthUi();

    const hostText = hostname || '(none)';
    metaHost.textContent = hostText;
    metaFrames.textContent = String(frameCount);
    metaElapsed.textContent = String(Math.floor((elapsedMs || 0) / 1000));
    const remainingSec = Math.max(0, Math.ceil((timing?.remainingMs ?? 0) / 1000));
    metaScanWindow.textContent = timing?.ready
      ? 'ready (15s)'
      : `collecting (${remainingSec}s)`;
    metaVectorCounts.textContent = `${featureCount56 ?? 56} / ${featureCount46 ?? 46}`;

    if (!activeTabScannable) {
      reloadTabBtn.hidden = false;
      if (!isScanning && verdictCard.hidden) {
        setRing('idle', 'WAIT', hostText);
      }
      if (!errorSticky && Date.now() >= statusHoldUntil) {
        setStatus('Page frames are not ready yet. Reload the tab if this stays at 0.');
      }
    } else {
      reloadTabBtn.hidden = true;
      if (!isScanning && verdictCard.hidden) {
        if (timing?.ready) {
          setRing('idle', 'READY', hostText);
        } else {
          setRing('loading', `${remainingSec}s`, hostText);
        }
      }
      clearStatusIfAllowed();
    }

    renderTable(netBody, NET_FEATURE_KEYS, net, 'net_');
    renderTable(groupABody, GROUP_A_COUNTERS, pt);
    renderTable(extraBody, EXTRA_COUNTERS, pt);

    summaryEl.hidden = false;
    netSection.hidden = false;
    groupASection.hidden = false;
    extraDetails.hidden = false;
  } catch {
    activeTabScannable = false;
    syncAuthUi();
    reloadTabBtn.hidden = false;
    setRing('idle', 'ERR', 'Retry');
    setStatus('Error reading tab counters.', true);
  }
}

reloadTabBtn.addEventListener('click', async () => {
  if (activeTabId === null) return;
  errorSticky = false;
  setRing('loading', '...', 'Reloading');
  setStatus('Reloading page...', false, 3000);
  await ext.tabs.reload(activeTabId);
  await refresh();
});

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const apiBaseUrl = (apiBaseInput && apiBaseInput.value.trim()) || DEFAULT_API_BASE_URL;

  if (!email || !password) {
    setStatus('Enter both your email and password.', true);
    return;
  }

  errorSticky = false;
  loginSubmit.disabled = true;
  try {
    authState = await loginExtension(email, password, apiBaseUrl);
    passwordInput.value = '';
    syncAuthUi();
    setStatus('Signed in! Your scans will now be saved to your history.', false, 4000);
    await refresh();
  } catch (err) {
    setStatus(err?.message || 'Sign-in failed.', true);
  } finally {
    loginSubmit.disabled = false;
  }
});

logoutBtn.addEventListener('click', async () => {
  await clearStoredAuth();
  authState = { token: '', user: null, apiBaseUrl: authState.apiBaseUrl };
  verdictCard.hidden = true;
  syncAuthUi();
  setStatus('Signed out. You can still scan as a guest.', false, 3000);
});

scanBtn.addEventListener('click', async () => {
  if (activeTabId === null || !activeTabScannable || isScanning) return;
  isScanning = true;
  errorSticky = false;
  syncAuthUi();
  const hostLabel = metaHost.textContent || 'site';
  const isGuestScan = !authState.token;
  setRing('loading', 'SCAN', hostLabel);
  setStatus(
    isGuestScan
      ? `Scanning ${hostLabel} as guest (history won't be saved)...`
      : `Your site is being scanned (${hostLabel})...`,
    false,
    15000
  );

  try {
    const payloadRes = await ext.runtime.sendMessage({
      type: 'get-scan-payload',
      tabId: activeTabId,
    });
    if (!payloadRes?.ok || !payloadRes.payload) {
      throw new Error(payloadRes?.error || 'Could not build scan payload.');
    }

    const scanRes = await submitScanPayload(
      payloadRes.payload,
      authState.token || '',
      authState.apiBaseUrl || DEFAULT_API_BASE_URL
    );
    errorSticky = false;
    statusHoldUntil = 0;
    if (isGuestScan) {
      setStatus('Guest scan complete. Sign in to save history.', false, 5000);
    } else {
      statusEl.hidden = true;
    }
    renderVerdict(scanRes, payloadRes.payload.hostname, isGuestScan);
  } catch (err) {
    setRing('idle', 'ERR', hostLabel);
    setStatus(err?.message || 'Scan failed.', true);
  } finally {
    isScanning = false;
    syncAuthUi();
  }
});

void refresh();
const timerId = setInterval(() => {
  void refresh();
}, 1000);

window.addEventListener('unload', () => {
  clearInterval(timerId);
});
