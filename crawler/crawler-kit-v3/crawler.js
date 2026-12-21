// crawler.js (v3) - multi-page, resumable collection; one JSONL record per page.
// Usage: node crawler.js --seeds data/seeds.csv --out data/raw_v3.jsonl --concurrency 8 --dwell 2500 --max-pages 4
// Options: --scheme https|http   --headed true   --location "City, Country"   --args "--flag1 --flag2"
//
// v2 changes: counters are collected from EVERY frame (periodic flush via a binding, merged here),
// third-party is decided after the load against the seed AND final domain (redirect-aware),
// www. retry, final URL / HTTP status / title / page-quality capture, per-request records by hostname,
// contexts are always closed (no leaks on timeouts), popups and dialogs are closed.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { getDomain } = require('tldts');
const crypto = require('crypto');
const readline = require('readline');

const args = Object.fromEntries(
  process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), [])
);
const SEEDS = args.seeds || 'data/seeds.csv';
const OUT = args.out || 'data/raw_v2.jsonl';
const CONC = parseInt(args.concurrency || '4', 10);
const DWELL = parseInt(args.dwell || '2500', 10);
const MAX_PAGES = Math.max(1, Math.min(4, parseInt(args.maxPages || args['max-pages'] || '4', 10)));
const NAV_TIMEOUT = parseInt(args.navTimeout || '18000', 10);
const LIMIT = args.limit ? parseInt(args.limit, 10) : Infinity;
const SCHEME = args.scheme || 'https';
const HEADED = args.headed === 'true';
const LOCATION = args.location || 'unspecified';
const EXTRA_ARGS = args.args ? args.args.split(/\s+/).filter(Boolean) : [];
const SITE_TIMEOUT = NAV_TIMEOUT + DWELL + 18000;

const INSTR = fs.readFileSync(path.join(__dirname, 'instrumentation.js'), 'utf8');

// Titles / first text of block, challenge, error and parked pages.
const BLOCK_SRC = 'just a moment|attention required|access denied|are you a (robot|human)|captcha|verify you are human|' +
  'security check|checking your browser|ddos protection|forbidden|403 error|error 403|domain (name )?(is )?for sale|' +
  'this domain (may be|is) for sale|buy this domain|parked|site can.t be reached|502 bad gateway|503 service|' +
  'page not found|404 not found';
const BLOCK_RE = new RegExp(BLOCK_SRC, 'i');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (p, ms, label = 'timeout') =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(label)), ms))]);

const reg = (host) => (host ? (getDomain(host) || host) : null); // registrable domain (eTLD+1)
const hostOf = (u) => { try { return new URL(u).hostname || null; } catch (e) { return null; } };

function parseCsvLine(line) {
  const out = []; let value = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"' && quoted && line[i + 1] === '"') { value += '"'; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) { out.push(value); value = ''; }
    else value += c;
  }
  out.push(value); return out;
}
function readSeeds(file) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const header = parseCsvLine(lines.shift()).map(x => x.trim());
  return lines.map(line => {
    const c = parseCsvLine(line);
    return Object.fromEntries(header.map((h, i) => [h, (c[i] || '').trim()]));
  }).filter(s => s.domain);
}
function canonicalUrl(raw, base) {
  try {
    const u = new URL(raw, base);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
    u.hash = '';
    // Query strings are deliberately omitted: they often contain session IDs or tracking tokens.
    u.search = '';
    u.hostname = u.hostname.toLowerCase();
    if ((u.protocol === 'https:' && u.port === '443') || (u.protocol === 'http:' && u.port === '80')) u.port = '';
    if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, '');
    return u.toString();
  } catch { return null; }
}
function recordId(domain, url) {
  return crypto.createHash('sha256').update(`${domain.toLowerCase()}\n${url}`).digest('hex').slice(0, 24);
}
async function readProgress(file) {
  const ids = new Set(), homepageLinks = new Map(), domainCounts = new Map();
  if (!fs.existsSync(file)) return { ids, homepageLinks, domainCounts };
  // Find and remove a torn final line without loading the full JSONL dataset into RAM.
  const stat = fs.statSync(file);
  if (stat.size > 0) {
    const fd = fs.openSync(file, 'r+');
    try {
      const last = Buffer.alloc(1);
      fs.readSync(fd, last, 0, 1, stat.size - 1);
      if (last[0] !== 10) {
        const chunkSize = 64 * 1024;
        let pos = stat.size, cut = 0, found = false;
        while (pos > 0 && !found) {
          const start = Math.max(0, pos - chunkSize);
          const chunk = Buffer.alloc(pos - start);
          fs.readSync(fd, chunk, 0, chunk.length, start);
          const nl = chunk.lastIndexOf(10);
          if (nl >= 0) { cut = start + nl + 1; found = true; }
          pos = start;
        }
        fs.ftruncateSync(fd, cut);
      }
    } finally { fs.closeSync(fd); }
  }
  const lines = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line);
      if (r.record_id) { ids.add(r.record_id); domainCounts.set(r.domain, (domainCounts.get(r.domain) || 0) + 1); }
      if (Array.isArray(r.discovered_urls) && (domainCounts.get(r.domain) || 0) < MAX_PAGES) {
        const prior = homepageLinks.get(r.domain) || [];
        homepageLinks.set(r.domain, [...new Set([...prior, ...r.discovered_urls])].slice(0, 60));
      }
    } catch {}
  }
  for (const [domain, count] of domainCounts) if (count >= MAX_PAGES) homepageLinks.delete(domain);
  return { ids, homepageLinks, domainCounts };
}

function appendRecord(file, rec) {
  const fd = fs.openSync(file, 'a');
  try { fs.writeSync(fd, JSON.stringify(rec) + '\n'); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
}
function isSameSite(url, seedDomain) {
  const h = hostOf(url);
  const baseHost = String(seedDomain || '').replace(/:\d+$/, '');
  return !!h && (reg(h) === reg(baseHost));
}
function rankLink(url) {
  const p = new URL(url).pathname.toLowerCase();
  if (/\.(?:pdf|zip|rar|7z|jpg|jpeg|png|gif|webp|svg|mp4|mp3|css|js|xml|json|ico|woff2?|ttf|eot)$/i.test(p)) return -100;
  if (/\b(login|log-in|logout|sign-in|signin|register|signup|cart|checkout|account|privacy-policy|cookie-policy|terms|wp-admin)\b/.test(p)) return -20;
  if (p === '/' || p.length > 180) return -10;
  return Math.min(p.split('/').filter(Boolean).length, 4) + Math.min(p.length / 60, 2);
}

// Merge the per-frame snapshots: sums for counts, min for first_api_ms, max for user_gesture.
function aggregate(snaps, fpSet) {
  const total = {};
  let first = -1;
  let gesture = 0;
  const tp = { tp_canvas_reads: 0, tp_canvas_text: 0, tp_measureText: 0, tp_webgl_debug: 0, tp_audio: 0,
               tp_beacon_calls: 0, tp_storage_ops: 0, tp_geo_calls: 0 };
  let nFrames = 0, nThird = 0;
  for (const s of snaps.values()) {
    const p = s.pt || {};
    nFrames++;
    const isThird = !!s.host && !fpSet.has(reg(s.host));
    if (isThird) nThird++;
    for (const [k, v] of Object.entries(p)) {
      if (k === 'first_api_ms') { if (v >= 0 && (first < 0 || v < first)) first = v; }
      else if (k === 'user_gesture') gesture = Math.max(gesture, v);
      else total[k] = (total[k] || 0) + v;
    }
    if (isThird) {
      tp.tp_canvas_reads += (p.canvas_toDataURL || 0) + (p.canvas_toBlob || 0) + (p.canvas_getImageData || 0);
      tp.tp_canvas_text += p.canvas_text_draw || 0;
      tp.tp_measureText += p.canvas_measureText || 0;
      tp.tp_webgl_debug += p.webgl_debug_renderer || 0;
      tp.tp_audio += (p.audio_oscillator || 0) + (p.audio_analyser || 0) + (p.audio_offline || 0);
      tp.tp_beacon_calls += p.beacon_calls || 0;
      tp.tp_storage_ops += (p.ls_get || 0) + (p.ls_set || 0) + (p.cookie_writes || 0);
      tp.tp_geo_calls += p.geo_calls || 0;
    }
  }
  total.first_api_ms = first;
  total.user_gesture = gesture;
  return { pt: total, tp, frames: { n: nFrames, third: nThird } };
}

function pageQuality(status, title, textLen, blockText) {
  if (status && status >= 400) return 'bad_status';
  if (BLOCK_RE.test(title || '') || blockText) return 'blocked';
  if (textLen < 200) return 'tiny';
  return 'ok';
}

async function run(ctx, seed, rec, targetUrl) {
  const seedHost = seed.domain.replace(/:\d+$/, '');
  const snaps = new Map();
  const reqs = {}; // hostname -> counters
  const bump = (h, k, v = 1) => {
    const o = reqs[h] || (reqs[h] = { n: 0, post_n: 0, post_bytes: 0, script_n: 0, img_n: 0, pixel_n: 0 });
    o[k] += v;
  };

  await ctx.exposeBinding('__ptReport', (_src, json) => {
    try { const s = JSON.parse(json); if (s && s.doc) snaps.set(s.doc, s); } catch (e) {}
  });
  await ctx.addInitScript(INSTR);

  ctx.on('request', (r) => {
    const h = hostOf(r.url());
    if (!h) return;
    bump(h, 'n');
    const t = r.resourceType();
    if (t === 'script') bump(h, 'script_n');
    if (t === 'image') bump(h, 'img_n');
    if (r.method() === 'POST') {
      bump(h, 'post_n');
      try { const pd = r.postData(); if (pd) bump(h, 'post_bytes', pd.length); } catch (e) {}
    }
  });
  ctx.on('response', (resp) => {
    try {
      if (resp.request().resourceType() === 'image') {
        const cl = parseInt(resp.headers()['content-length'] || '-1', 10);
        const h = hostOf(resp.url());
        if (h && cl >= 0 && cl <= 100) bump(h, 'pixel_n'); // tiny images are typical tracking pixels
      }
    } catch (e) {}
  });

  const page = await ctx.newPage();
  ctx.on('page', (p) => { if (p !== page) p.close().catch(() => {}); }); // close popups
  page.on('dialog', (d) => d.dismiss().catch(() => {}));

  // navigation: bare domain first, then www. if the connection fails
  const candidates = targetUrl ? [targetUrl] : [`${SCHEME}://${seed.domain}`];
  if (!seed.domain.startsWith('www.') && targetUrl) {
    try { const u = new URL(targetUrl); if (u.pathname === '/' && u.hostname === seed.domain) candidates.push(`${SCHEME}://www.${seed.domain}`); } catch {}
  } else if (!targetUrl && !seed.domain.startsWith('www.')) candidates.push(`${SCHEME}://www.${seed.domain}`);
  let resp = null, lastErr = null;
  for (let i = 0; i < candidates.length; i++) {
    try {
      resp = await page.goto(candidates[i], { timeout: NAV_TIMEOUT, waitUntil: 'domcontentloaded' });
      rec.used_www = i === 1;
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e;
      if (/timeout/i.test(e.message)) break; // do not spend another 30 s on a slow site
      // leave Chromium's error page before the next attempt, otherwise the 2nd goto collides with it
      await page.goto('about:blank').catch(() => {});
      await sleep(300);
    }
  }
  if (lastErr) throw lastErr;

  rec.load_ms = Date.now() - rec.t_start;
  rec.http_status = resp ? resp.status() : null;
  await page.waitForLoadState('load', { timeout: 8000 }).catch(() => {});

  // let the page run and scroll to trigger lazy behavior (no clicks)
  const step = Math.max(250, Math.floor(DWELL / 2));
  for (let i = 0; i < 2; i++) {
    await page.mouse.wheel(0, 700).catch(() => {});
    await sleep(step);
  }

  // final collection from frames that are still alive (snapshots are cumulative per document)
  for (const f of page.frames()) {
    try {
      const s = await withTimeout(f.evaluate(() => (window.__ptSnap ? window.__ptSnap() : null)), 3000);
      if (s) { const o = JSON.parse(s); snaps.set(o.doc, o); }
    } catch (e) {}
  }

  let finalHost = null;
  try {
    const u = new URL(page.url());
    rec.final_url = u.origin + u.pathname; // no query string: it may contain tokens
    finalHost = u.hostname;
  } catch (e) {}
  rec.final_domain = reg(finalHost);
  const fpSet = new Set([reg(seedHost), reg(finalHost)].filter(Boolean));
  rec.redirected = rec.final_domain !== reg(seedHost);

  const info = await withTimeout(page.evaluate((src) => {
    const scripts = Array.from(document.scripts);
    const text = (document.body && document.body.innerText) || '';
    return {
      title: (document.title || '').slice(0, 200),
      text_len: text.length,
      block_text: new RegExp(src, 'i').test(text.slice(0, 300)),
      n_scripts: scripts.length,
      n_inline: scripts.filter((s) => !s.src).length,
      inline_chars: scripts.filter((s) => !s.src).reduce((a, s) => a + s.textContent.length, 0),
      n_iframes: document.querySelectorAll('iframe').length,
      n_links: document.links.length,
    };
  }, BLOCK_SRC), 5000).catch(() => null);

  if (info) {
    rec.title = info.title;
    rec.text_len = info.text_len;
    rec.page = { n_scripts: info.n_scripts, n_inline: info.n_inline, inline_chars: info.inline_chars,
                 n_iframes: info.n_iframes, n_links: info.n_links };
    rec.page_quality = pageQuality(rec.http_status, info.title, info.text_len, info.block_text);
  } else {
    rec.page_quality = 'unreadable';
  }

  const agg = aggregate(snaps, fpSet);
  if (snaps.size === 0) { rec.status = 'no_hooks'; rec.error = 'no frame reported counters'; }
  rec.pt = agg.pt;
  rec.tp = agg.tp;
  rec.frames = agg.frames;

  // Discover same-site HTML links for subsequent page-level observations.
  const links = await page.evaluate(() => Array.from(document.querySelectorAll('a[href]'))
    .map(a => a.href).filter(Boolean).slice(0, 2000)).catch(() => []);
  const unique = new Set();
  rec.discovered_urls = links.map(u => canonicalUrl(u, page.url()))
    .filter(u => u && isSameSite(u, seedHost) && !unique.has(u) && unique.add(u))
    .sort((a, b) => rankLink(b) - rankLink(a)).slice(0, 80);

  // network summary, decided AFTER the load against the seed and final registrable domains
  const reqOut = {};
  const net = { req_total: 0, req_third: 0, post_third: 0, post_bytes_third: 0, pixel_req: 0,
                script_req: 0, script_req_third: 0, img_req_third: 0, unique_third: 0 };
  const thirdRegs = new Set();
  for (const [h, o] of Object.entries(reqs)) {
    const r = reg(h);
    const third = !fpSet.has(r);
    reqOut[h] = { ...o, reg: r, third };
    net.req_total += o.n;
    net.script_req += o.script_n;
    if (third) {
      net.req_third += o.n;
      net.post_third += o.post_n;
      net.post_bytes_third += o.post_bytes;
      net.pixel_req += o.pixel_n;
      net.script_req_third += o.script_n;
      net.img_req_third += o.img_n;
      thirdRegs.add(r);
    }
  }
  net.unique_third = thirdRegs.size;
  rec.net = net;
  rec.reqs = reqOut;
}

async function crawlOne(browser, seed, targetUrl, pageIndex) {
  const rec = { domain: seed.domain, tranco_rank: seed.rank ? Number(seed.rank) : null, source: seed.source || 'tranco',
    crawled_at: new Date().toISOString(), t_start: Date.now(), status: 'ok', error: null, load_ms: null,
    used_www: false, page_index: pageIndex, page_url: targetUrl, record_id: recordId(seed.domain, targetUrl) };
  const ctx = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    locale: 'en-US',
  });
  let timedOut = false;
  const guard = setTimeout(() => { timedOut = true; ctx.close().catch(() => {}); }, SITE_TIMEOUT);
  try { await run(ctx, seed, rec, targetUrl); }
  catch (e) { rec.status = timedOut || /timeout/i.test(e.message) ? 'timeout' : 'error'; rec.error = String(e.message).split('\n')[0].slice(0, 200); }
  finally { clearTimeout(guard); await ctx.close().catch(() => {}); }
  rec.crawl_ms = Date.now() - rec.t_start; delete rec.t_start;
  return rec;
}

(async () => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const progress = await readProgress(OUT);
  const queue = readSeeds(SEEDS).slice(0, LIMIT);
  const totalPages = queue.length * MAX_PAGES;
  console.log(`Domains queued: ${queue.length}; max pages/domain: ${MAX_PAGES}; completed page records: ${progress.ids.size}`);

  let finishing = false;
  const browser = await chromium.launch({ headless: !HEADED, args: EXTRA_ARGS });
  browser.on('disconnected', () => {
    if (!finishing) { console.error('Browser closed unexpectedly. Re-run the same command to resume.'); process.exit(2); }
  });
  const metaFile = path.join(path.dirname(OUT), 'crawl_meta.json');
  const meta = { started_at: new Date().toISOString(), node: process.version,
    playwright: require('playwright/package.json').version, chromium: browser.version(), headless: !HEADED,
    scheme: SCHEME, concurrency: CONC, dwell_ms: DWELL, nav_timeout_ms: NAV_TIMEOUT, max_pages_per_domain: MAX_PAGES,
    crawl_location: LOCATION, seeds_file: SEEDS, out_file: OUT, consent_banners: 'not clicked',
    interactions: 'mouse-wheel scrolling only, no clicks', record_unit: 'one page per JSONL line' };
  fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2));

  let idx = 0, saved = 0, failed = 0, skipped = 0;
  let stopping = false;
  const stop = () => { stopping = true; console.log('\nStop requested; finishing current page and saving it before exit...'); };
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
  async function worker() {
    while (!stopping && idx < queue.length) {
      const seed = queue[idx++];
      const home = canonicalUrl(`${SCHEME}://${seed.domain}`);
      let candidates = progress.homepageLinks.get(seed.domain) || [];
      if (!progress.ids.has(recordId(seed.domain, home))) candidates = [home];
      else if (!candidates.length) {
        // Homepage exists but its discovery list may be absent in older output; revisit only for discovery.
        candidates = [home];
      }
      const seen = new Set();
      let pageCount = progress.domainCounts.get(seed.domain) || 0;
      while (!stopping && candidates.length && pageCount < MAX_PAGES) {
        const target = candidates.shift();
        if (!target || seen.has(target)) continue;
        seen.add(target);
        const id = recordId(seed.domain, target);
        if (progress.ids.has(id)) {
          skipped++;
          // For a completed homepage, its saved discovered_urls seed the remaining queue.
          if (target === home && progress.homepageLinks.has(seed.domain)) candidates.push(...progress.homepageLinks.get(seed.domain));
          continue;
        }
        const rec = await crawlOne(browser, seed, target, pageCount + 1);
        appendRecord(OUT, rec); // fsync after EVERY completed page; interruption-safe progress
        progress.ids.add(id); saved++; pageCount++; progress.domainCounts.set(seed.domain, pageCount);
        if (pageCount === 1 && Array.isArray(rec.discovered_urls)) {
          const merged = [...new Set([...(progress.homepageLinks.get(seed.domain) || []), ...rec.discovered_urls])].slice(0, 60);
          progress.homepageLinks.set(seed.domain, merged);
          candidates.push(...rec.discovered_urls);
        } else if (Array.isArray(rec.discovered_urls)) {
          // Breadth-first discovery, preserving stable order and avoiding duplicates.
          const merged = [...new Set([...(progress.homepageLinks.get(seed.domain) || []), ...rec.discovered_urls])].slice(0, 60);
          progress.homepageLinks.set(seed.domain, merged);
          candidates.push(...rec.discovered_urls.filter(u => !seen.has(u)));
        }
        if (rec.status !== 'ok' || rec.page_quality !== 'ok') failed++;
        if (saved % 10 === 0) console.log(`saved=${saved} failed_or_low_quality=${failed} skipped=${skipped} domains_started=${idx}/${queue.length}`);
      }
    }
  }
  try {
    await Promise.all(Array.from({ length: CONC }, worker));
  } finally {
    finishing = true;
    await browser.close().catch(() => {});
    meta.finished_at = new Date().toISOString(); meta.records_saved_this_run = saved; meta.failed_or_low_quality = failed;
    fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2));
  }
  console.log(`Run ended. saved=${saved}, failed_or_low_quality=${failed}, already_present_skipped=${skipped}. Output: ${OUT}`);
  if (stopping) process.exitCode = 130;
})().catch(e => { console.error(e); process.exit(1); });
