// Usage:
//   node extension/test/compare-parity.mjs \
//     --crawler data/raw_v2.jsonl \
//     --ext extension/test/ext_exports.jsonl \
//     --out extension/test/parity_report.md

import fs from 'node:fs';
import path from 'node:path';

const ALL_56 = [
  'canvas_toDataURL', 'canvas_getImageData', 'canvas_text_draw', 'canvas_measureText',
  'canvas_text_before_read', 'webgl_getParameter', 'webgl_getExtension', 'webgl_readPixels',
  'webgl_debug_renderer', 'audio_oscillator', 'audio_analyser', 'audio_offline',
  'nav_hardwareConcurrency', 'nav_deviceMemory', 'nav_plugins', 'nav_languages',
  'screen_reads', 'geo_calls', 'notif_requests', 'ls_get', 'ls_set', 'ss_get', 'ss_set',
  'cookie_writes', 'cookie_reads', 'idb_open', 'beacon_calls', 'beacon_bytes',
  'fetch_calls', 'xhr_calls', 'has_api_calls',
  'tp_canvas_reads', 'tp_canvas_text', 'tp_measureText', 'tp_webgl_debug',
  'tp_audio', 'tp_beacon_calls', 'tp_storage_ops',
  'frames_n', 'frames_third',
  'page_n_scripts', 'page_n_inline', 'page_inline_chars', 'page_n_iframes',
  'page_n_links', 'page_inline_ratio',
  'net_req_total', 'net_req_third', 'net_post_third', 'net_post_bytes_third',
  'net_pixel_req', 'net_script_req', 'net_script_req_third', 'net_img_req_third',
  'net_unique_third', 'net_third_ratio',
];

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--') && argv[i + 1]) {
      args[argv[i].slice(2)] = argv[i + 1];
      i++;
    }
  }
  return args;
}

function readJsonl(filePath) {
  if (!fs.existsSync(filePath)) return [];
  return fs
    .readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function normalizeHost(h) {
  return String(h || '').trim().toLowerCase().replace(/^www\./, '').replace(/:\d+$/, '');
}

function extractCrawlerFeatures(rec) {
  const pt = rec.pt || {};
  const tp = rec.tp || {};
  const frames = rec.frames || {};
  const page = rec.page || {};
  const net = rec.net || {};

  const nScripts = Number(page.n_scripts) || 0;
  const nInline = Number(page.n_inline) || 0;
  const reqTotal = Number(net.req_total) || 0;
  const reqThird = Number(net.req_third) || 0;

  return {
    ...pt,
    has_api_calls: typeof pt.first_api_ms === 'number' && pt.first_api_ms >= 0 ? 1 : 0,
    ...tp,
    frames_n: Number(frames.n) || 0,
    frames_third: Number(frames.third) || 0,
    page_n_scripts: nScripts,
    page_n_inline: nInline,
    page_inline_chars: Number(page.inline_chars) || 0,
    page_n_iframes: Number(page.n_iframes) || 0,
    page_n_links: Number(page.n_links) || 0,
    page_inline_ratio: nScripts > 0 ? nInline / Math.max(nScripts, 1) : 0,
    net_req_total: reqTotal,
    net_req_third: reqThird,
    net_post_third: Number(net.post_third) || 0,
    net_post_bytes_third: Number(net.post_bytes_third) || 0,
    net_pixel_req: Number(net.pixel_req) || 0,
    net_script_req: Number(net.script_req) || 0,
    net_script_req_third: Number(net.script_req_third) || 0,
    net_img_req_third: Number(net.img_req_third) || 0,
    net_unique_third: Number(net.unique_third) || 0,
    net_third_ratio: reqTotal > 0 ? reqThird / Math.max(reqTotal, 1) : 0,
  };
}

function num(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

const args = parseArgs(process.argv.slice(2));
const crawlerFile = args.crawler || 'data/raw_v2.jsonl';
const extFile = args.ext || 'extension/test/ext_exports.jsonl';
const outFile = args.out || 'extension/test/parity_report.md';

const crawlerRows = readJsonl(crawlerFile);
const extRows = readJsonl(extFile);

const crawlerByHost = new Map();
for (const row of crawlerRows) {
  const key = normalizeHost(row.final_domain || row.domain);
  if (key) crawlerByHost.set(key, row);
}

const extByHost = new Map();
for (const row of extRows) {
  const key = normalizeHost(row.finalDomain || row.hostname);
  if (key) extByHost.set(key, row);
}

const matchedHosts = Array.from(extByHost.keys()).filter((h) => crawlerByHost.has(h));
const featureStats = Object.fromEntries(
  ALL_56.map((f) => [f, { exact: 0, total: 0, sumAbsDiff: 0, maxAbsDiff: 0 }])
);

const lines = [
  '# PrivacyLens Parity Report (Crawler vs Extension)',
  '',
  `- Crawler rows: ${crawlerRows.length} (\`${crawlerFile}\`)`,
  `- Extension rows: ${extRows.length} (\`${extFile}\`)`,
  `- Matched sites: ${matchedHosts.length}`,
  '',
  '## Per-Feature Summary (56 features)',
  '',
  '| Feature | Exact Match | Mean Abs Diff | Max Abs Diff |',
  '|---|---:|---:|---:|',
];

for (const host of matchedHosts) {
  const cFeat = extractCrawlerFeatures(crawlerByHost.get(host));
  const eFeat = extByHost.get(host).features || {};

  for (const f of ALL_56) {
    const cv = num(cFeat[f]);
    const ev = num(eFeat[f]);
    const diff = Math.abs(cv - ev);
    const st = featureStats[f];
    st.total += 1;
    if (diff < 1e-6) st.exact += 1;
    st.sumAbsDiff += diff;
    if (diff > st.maxAbsDiff) st.maxAbsDiff = diff;
  }
}

for (const f of ALL_56) {
  const st = featureStats[f];
  const pct = st.total > 0 ? `${st.exact}/${st.total} (${Math.round((st.exact / st.total) * 100)}%)` : '0/0';
  const mad = st.total > 0 ? (st.sumAbsDiff / st.total).toFixed(3) : '0.000';
  lines.push(`| \`${f}\` | ${pct} | ${mad} | ${st.maxAbsDiff.toFixed(3)} |`);
}

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, lines.join('\n') + '\n', 'utf8');
console.log(`Parity report written to ${outFile} (${matchedHosts.length} matched sites).`);
