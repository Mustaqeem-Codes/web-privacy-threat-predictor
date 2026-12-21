import { registrableDomain } from './tldts-domain.js';

export const NET_FEATURE_KEYS = Object.freeze([
  'net_req_total',
  'net_req_third',
  'net_post_third',
  'net_post_bytes_third',
  'net_pixel_req',
  'net_script_req',
  'net_script_req_third',
  'net_img_req_third',
  'net_unique_third',
  'net_third_ratio',
]);

export function hostOfUrl(url) {
  if (!url || typeof url !== 'string') return null;
  try {
    return new URL(url).hostname || null;
  } catch {
    return null;
  }
}

export function createNetworkBucket() {
  return {
    startedAt: Date.now(),
    seedHost: '',
    finalHost: '',
    reqs: {}, // hostname -> { n, post_n, post_bytes, script_n, img_n, pixel_n }
  };
}

function ensureHostEntry(reqs, host) {
  if (!reqs[host]) {
    reqs[host] = {
      n: 0,
      post_n: 0,
      post_bytes: 0,
      script_n: 0,
      img_n: 0,
      pixel_n: 0,
    };
  }
  return reqs[host];
}

export function recordCompletedRequest(bucket, details) {
  if (!bucket || !details || typeof details !== 'object') return;
  const host = hostOfUrl(details.url);
  if (!host) return;

  const entry = ensureHostEntry(bucket.reqs, host);
  entry.n += 1;

  if (details.type === 'main_frame' && !bucket.seedHost) {
    bucket.seedHost = host;
  }
  if (details.type === 'main_frame') {
    bucket.finalHost = host;
  }

  if (details.type === 'script') {
    entry.script_n += 1;
  }
  if (details.type === 'image') {
    entry.img_n += 1;
  }
  if (details.method === 'POST') {
    entry.post_n += 1;
  }
}

export function recordResponseHeaders(bucket, details) {
  if (!bucket || !details || typeof details !== 'object') return;
  if (details.type !== 'image') return;

  const host = hostOfUrl(details.url);
  if (!host) return;

  const headers = Array.isArray(details.responseHeaders) ? details.responseHeaders : [];
  const clHeader = headers.find((h) => h && typeof h.name === 'string' && h.name.toLowerCase() === 'content-length');
  if (!clHeader || typeof clHeader.value !== 'string') return;

  const contentLength = Number.parseInt(clHeader.value.trim(), 10);
  if (Number.isFinite(contentLength) && contentLength >= 0 && contentLength <= 100) {
    const entry = ensureHostEntry(bucket.reqs, host);
    entry.pixel_n += 1;
  }
}

export function summarizeNetwork(bucket, { seedHost = '', finalHost = '' } = {}) {
  const reqs = bucket && bucket.reqs && typeof bucket.reqs === 'object' ? bucket.reqs : {};
  const effectiveSeed = seedHost || bucket?.seedHost || '';
  const effectiveFinal = finalHost || bucket?.finalHost || effectiveSeed;

  const fpSet = new Set(
    [registrableDomain(effectiveSeed), registrableDomain(effectiveFinal)].filter(Boolean)
  );

  const reqOut = {};
  const net = {
    req_total: 0,
    req_third: 0,
    post_third: 0,
    post_bytes_third: 0,
    pixel_req: 0,
    script_req: 0,
    script_req_third: 0,
    img_req_third: 0,
    unique_third: 0,
    third_ratio: 0,
  };

  const thirdRegs = new Set();

  for (const [host, o] of Object.entries(reqs)) {
    const reg = registrableDomain(host);
    const third = Boolean(reg) && !fpSet.has(reg);
    reqOut[host] = { ...o, reg, third };

    net.req_total += o.n || 0;
    net.script_req += o.script_n || 0;

    if (third) {
      net.req_third += o.n || 0;
      net.post_third += o.post_n || 0;
      net.post_bytes_third += o.post_bytes || 0;
      net.pixel_req += o.pixel_n || 0;
      net.script_req_third += o.script_n || 0;
      net.img_req_third += o.img_n || 0;
      thirdRegs.add(reg);
    }
  }

  net.unique_third = thirdRegs.size;
  net.third_ratio = net.req_total > 0 ? net.req_third / net.req_total : 0;

  return {
    firstPartyDomains: Array.from(fpSet),
    net,
    reqs: reqOut,
  };
}
