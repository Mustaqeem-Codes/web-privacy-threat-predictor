// selftest.js - checks the crawler against a LOCAL fake web (no internet needed).
// Run: node selftest.js        (set CRAWLER_TEST_ARGS="--args --no-proxy-server" if you are behind a proxy)
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 8099;
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(8);
const page = (title, body, extra = '') => `<!doctype html><html><head><title>${title}</title></head><body><h1>${title}</h1><p>${LOREM}</p>${body}${extra}</body></html>`;

const FP_SCRIPT = `<script>
const c=document.createElement('canvas');const x=c.getContext('2d');x.fillText('fingerprint test',2,10);
c.toDataURL();x.getImageData(0,0,5,5);
const o=new OfflineAudioContext(1,44100,44100);o.createOscillator();o.createAnalyser();o.startRendering();
navigator.geolocation.getCurrentPosition(()=>{},()=>{});
</script>`;

const server = http.createServer((req, res) => {
  const host = (req.headers.host || '').split(':')[0];
  const html = (code, body) => { res.writeHead(code, { 'Content-Type': 'text/html' }); res.end(body); };
  if (host === 'site.localhost') {
    return html(200, page('Test Shop',
      `<iframe src="http://ads.localhost:${PORT}/ad.html"></iframe>
       <iframe id="e" src="http://eph.localhost:${PORT}/ad.html"></iframe>
       <img src="http://pixel.localhost:${PORT}/p.gif" width="1" height="1">`,
      `<script>localStorage.setItem('a','b');localStorage.getItem('a');
       navigator.sendBeacon('http://ads.localhost:${PORT}/b','x=1');
       setTimeout(()=>document.getElementById('e').remove(),2500);</script>`));
  }
  if (host === 'ads.localhost' || host === 'eph.localhost') return html(200, page('ad', '', FP_SCRIPT));
  if (host === 'pixel.localhost') { res.writeHead(200, { 'Content-Type': 'image/gif', 'Content-Length': GIF.length }); return res.end(GIF); }
  if (host === 'redir.localhost') { res.writeHead(302, { Location: `http://final.localhost:${PORT}/` }); return res.end(); }
  if (host === 'final.localhost') return html(200, page('Final Site', '', '<script src="/app.js"></script>'));
  if (req.url === '/app.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end('1;'); }
  if (host === 'nowww.localhost') return req.socket.destroy();       // bare domain refuses the connection
  if (host === 'www.nowww.localhost') return html(200, page('WWW Only', ''));
  if (host === 'blocked.localhost') return html(200, '<html><head><title>Just a moment...</title></head><body>wait</body></html>');
  if (host === 'missing.localhost') return html(404, page('Not here', ''));
  html(200, page('other', ''));
});

server.listen(PORT, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'selftest-'));
  const seeds = path.join(dir, 'seeds.csv');
  const out = path.join(dir, 'raw.jsonl');
  const names = ['site', 'redir', 'nowww', 'blocked', 'missing'];
  fs.writeFileSync(seeds, 'domain,rank,source\n' + names.map((n, i) => `${n}.localhost:${PORT},${i + 1},test`).join('\n') + '\n');
  const extra = (process.env.CRAWLER_TEST_ARGS || '').split(' ').filter(Boolean);
  const child = spawn('node', [path.join(__dirname, 'crawler.js'), '--seeds', seeds, '--out', out, '--scheme', 'http',
    '--concurrency', '1', '--dwell', '4000', ...extra], { stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  const killer = setTimeout(() => child.kill('SIGKILL'), 240000);
  child.on('close', () => { clearTimeout(killer); finish(); });

  function finish() {
  server.close();
  if (!fs.existsSync(out)) { console.log(log); console.log('FAIL: crawler produced no output'); process.exit(1); }
  const recs = Object.fromEntries(fs.readFileSync(out, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).map((x) => [x.domain.split('.')[0], x]));

  let fails = 0;
  const check = (name, cond, detail = '') => { console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (cond ? '' : '   -> ' + detail)); if (!cond) fails++; };
  const s = recs.site || {};
  check('site: crawled ok', s.status === 'ok' && s.page_quality === 'ok', JSON.stringify([s.status, s.page_quality, s.error]));
  check('iframe canvas calls are counted (top frame makes none)', s.pt && s.pt.canvas_toDataURL >= 2, JSON.stringify(s.pt && s.pt.canvas_toDataURL));
  check('self-removing iframe is not lost', s.tp && s.tp.tp_canvas_reads >= 4, JSON.stringify(s.tp));
  check('third-party frames detected', s.frames && s.frames.third >= 2, JSON.stringify(s.frames));
  check('audio + geolocation from iframes counted', s.pt && s.pt.audio_offline >= 2 && s.pt.geo_calls >= 2, JSON.stringify(s.pt && [s.pt.audio_offline, s.pt.geo_calls]));
  check('top-frame storage and beacon counted', s.pt && s.pt.ls_get >= 1 && s.pt.beacon_calls >= 1);
  check('first_api_ms is min over frames (>=0)', s.pt && s.pt.first_api_ms >= 0, JSON.stringify(s.pt && s.pt.first_api_ms));
  check('user_gesture stays 0 (crawler never clicks)', s.pt && s.pt.user_gesture === 0);
  check('tracking pixel detected as third-party pixel', s.net && s.net.pixel_req >= 1, JSON.stringify(s.net));
  check('third-party hosts recorded', s.reqs && s.reqs['ads.localhost'] && s.reqs['ads.localhost'].third === true);
  const d = recs.redir || {};
  check('redirect: final domain captured', d.redirected === true && /final\.localhost/.test(d.final_url || ''), JSON.stringify([d.redirected, d.final_url]));
  check('redirect: first-party assets NOT counted as third-party', d.net && d.net.req_third === 0, JSON.stringify(d.net));
  const n = recs.nowww || {};
  check('www. retry works', n.status === 'ok' && n.used_www === true, JSON.stringify([n.status, n.used_www, n.error]));
  check('block page flagged', (recs.blocked || {}).page_quality === 'blocked', JSON.stringify((recs.blocked || {}).page_quality));
  check('404 flagged', (recs.missing || {}).page_quality === 'bad_status', JSON.stringify((recs.missing || {}).page_quality));
  console.log(fails === 0 ? '\nALL CHECKS PASSED' : `\n${fails} CHECK(S) FAILED`);
  console.log('raw output for inspection: ' + out);
  process.exit(fails ? 1 : 0);
  }
});
