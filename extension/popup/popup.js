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
const apiBaseInput = document.getElementById('api-base'); // optional if removed from HTML
const emailInput = document.getElementById('login-email');
const passwordInput = document.getElementById('login-password');
const loginSubmit = document.getElementById('login-submit');

const statusEl = document.getElementById('status');
const verdictCard = document.getElementById('verdict-card');
const verdictLabel = document.getElementById('verdict-label');
const verdictConfidence = document.getElementById('verdict-confidence');
const verdictHost = document.getElementById('verdict-host');
const verdictExplanation = document.getElementById('verdict-explanation');
const dashboardLink = document.getElementById('dashboard-link');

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
let isScanning = false;
let errorSticky = false;
let statusHoldUntil = 0;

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
  authSummary.textContent = authed
    ? `Signed in: ${authState.user?.email || 'account'}`
    : 'Signed out';
  scanBtn.disabled = !authed || isScanning || activeTabId === null;
}

function renderVerdict(scanResponse, fallbackHost) {
  const scan = scanResponse?.scan && typeof scanResponse.scan === 'object'
    ? scanResponse.scan
    : scanResponse;
  const verdict = String(scan?.verdict || 'unknown').toLowerCase();
  const confidence = typeof scan?.confidence === 'number'
    ? `${Math.round(scan.confidence * 100)}%`
    : '';
  const scanId = scan?.scanId || scan?.id || scan?._id || '';

  verdictLabel.textContent = verdict;
  verdictLabel.className = `popup__badge popup__badge--${verdict}`;
  verdictConfidence.textContent = confidence ? `Confidence: ${confidence}` : '';
  verdictHost.textContent = scan?.hostname || fallbackHost || '';
  verdictExplanation.textContent =
    scan?.explanation ||
    'Verdict recorded. Open the dashboard for score breakdown and feedback.';
  dashboardLink.href = scanId
    ? `${DEFAULT_WEB_BASE_URL}/scan/${encodeURIComponent(scanId)}`
    : `${DEFAULT_WEB_BASE_URL}/dashboard`;
  verdictCard.hidden = false;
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
    syncAuthUi();

    if (activeTabId === null) {
      summaryEl.hidden = true;
      netSection.hidden = true;
      groupASection.hidden = true;
      extraDetails.hidden = true;
      if (!errorSticky && Date.now() >= statusHoldUntil) {
        setStatus('No active tab found.');
      }
      return;
    }

    const res = await ext.runtime.sendMessage({ type: 'get-tab-data', tabId: activeTabId });
    if (!res || !res.ok || !res.data) {
      summaryEl.hidden = true;
      netSection.hidden = true;
      groupASection.hidden = true;
      extraDetails.hidden = true;
      if (!errorSticky && Date.now() >= statusHoldUntil) {
        setStatus(
          'No data for this page yet. Chrome pages, new tabs, or pages opened before installing PrivacyLens need a reload.'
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

    metaHost.textContent = hostname || '(none)';
    metaFrames.textContent = String(frames?.n ?? 0);
    metaElapsed.textContent = String(Math.floor((elapsedMs || 0) / 1000));
    metaScanWindow.textContent = timing?.ready
      ? 'ready (15s)'
      : `collecting (${Math.ceil((timing?.remainingMs ?? 0) / 1000)}s)`;
    metaVectorCounts.textContent = `${featureCount56 ?? 56} / ${featureCount46 ?? 46}`;

    renderTable(netBody, NET_FEATURE_KEYS, net, 'net_');
    renderTable(groupABody, GROUP_A_COUNTERS, pt);
    renderTable(extraBody, EXTRA_COUNTERS, pt);

    clearStatusIfAllowed();
    summaryEl.hidden = false;
    netSection.hidden = false;
    groupASection.hidden = false;
    extraDetails.hidden = false;
  } catch {
    setStatus('Error reading tab counters.', true);
  }
}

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
    setStatus('Signed in! You can scan this site now.', false, 4000);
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
  setStatus('Signed out.', false, 3000);
});

scanBtn.addEventListener('click', async () => {
  if (!authState.token || activeTabId === null || isScanning) return;
  isScanning = true;
  errorSticky = false;
  syncAuthUi();
  setStatus('Submitting hostname scan...', false, 10000);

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
      authState.token,
      authState.apiBaseUrl
    );
    errorSticky = false;
    statusHoldUntil = 0;
    statusEl.hidden = true;
    renderVerdict(scanRes, payloadRes.payload.hostname);
  } catch (err) {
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