// Lightweight registrable-domain (eTLD+1) helper using a vendored tldts build if present,
// with a safe fallback for IP literals, localhost, and standard suffixes.
let cachedGetDomain = null;

async function loadTldts() {
  if (cachedGetDomain) return cachedGetDomain;
  try {
    const mod = await import('../vendor/tldts.esm.js');
    if (typeof mod.getDomain === 'function') {
      cachedGetDomain = mod.getDomain;
      return cachedGetDomain;
    }
  } catch {
    // Fallback used when vendor/tldts.esm.js is not vendored yet.
  }
  cachedGetDomain = fallbackGetDomain;
  return cachedGetDomain;
}

const MULTI_PART_SUFFIXES = new Set([
  'co.uk', 'org.uk', 'gov.uk', 'ac.uk',
  'com.au', 'net.au', 'org.au',
  'co.jp', 'or.jp', 'ne.jp',
  'com.pk', 'edu.pk', 'gov.pk',
  'co.in', 'com.tr', 'com.sa',
]);

function isIpv4(host) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
}

export function fallbackGetDomain(host) {
  if (!host || typeof host !== 'string') return null;
  const clean = host.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.+$/, '');
  if (!clean || clean === 'localhost' || isIpv4(clean) || clean.includes(':')) {
    return clean || null;
  }

  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;

  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_PART_SUFFIXES.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

export function registrableDomain(host) {
  if (!host || typeof host !== 'string') return null;
  const clean = host.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.+$/, '');
  if (!clean) return null;
  if (cachedGetDomain) {
    return cachedGetDomain(clean) || clean;
  }
  return fallbackGetDomain(clean);
}

export async function initDomainResolver() {
  await loadTldts();
}
