# Crawler kit v2 (Data Science step 1)

## What changed from v1 (and why)
| Problem in v1 | v2 fix |
|---|---|
| Only the top frame was read, so ad/analytics iframes were missed | Every frame reports its counters every second; the crawler merges them (sum, min for first_api_ms, max for user_gesture). A frame that removes itself is still captured. |
| First-party vs third-party decided with the seed domain | Decided after loading against seed AND final domain (redirect-aware); request hosts are stored in the raw file |
| Label "contacted any tracker" was true for 76% of sites | Narrow lists (Fingerprinting + Advertising + Analytics), a threshold K you choose from printed numbers, a clean "safe" class, and an "uncertain" class that is not used for training |
| Label built from the same columns the model sees | Target comes from domain lists only. The behavior rule is a cross-check, not a label |
| "ok" included block, error and parked pages | Saves final URL, HTTP status, title; page_quality = ok / blocked / bad_status / tiny; label.py drops the rest |
| first_api_ms = -1 left in place | NaN plus has_api_calls flag. first_api_ms now starts only on sensitive APIs |
| No www. retry | Retries with www. when the bare domain refuses the connection |
| Contexts leaked on timeouts | Always closed; popups and dialogs closed |

## Setup (once)
```
npm install
npx playwright install chromium
pip install pandas numpy
node selftest.js          # must print ALL CHECKS PASSED (uses a local fake web, no internet)
```
If your network uses a proxy and the self-test cannot load localhost pages, run
`CRAWLER_TEST_ARGS="--args --no-proxy-server" node selftest.js`.

## Run
```
mkdir data_v1 && mv data/* data_v1/      # keep the old crawl out of the way
python build_seeds.py --exclude exclude.txt     # exclude.txt is optional (adult/sensitive domains to skip)
npm run pilot                                   # 100 sites, about 10 minutes
python label.py --raw data/raw_pilot_v2.jsonl --out data/pilot.csv --features-out data/pilot_features.csv
```

## Pilot acceptance checklist (read the numbers label.py prints)
- Rows kept: at least about 55 to 60% of the 100 attempted. Lower: tell me the status and page_quality counts.
- Categories line printed by build_seeds.py should contain a Fingerprinting category. If not, the label will use Advertising/Analytics only.
- Prevalence table: choose a K where threat is roughly 15 to 40% and safe is not tiny. If safe is under about 10%, the lists are still too broad.
- In pilot.csv: `frames_third` above 0 for a good share of sites and `tp_*` columns not all 0. If all are 0, the iframe reporting is not working: run `node selftest.js` again.
- Rule components line: fonts/canvas/audio/webgl/geo counts show which behaviors exist in your data.
- Open data/manual_check.csv, fill `manual_label` (threat or safe) for about 30 rows, run
  `python label.py --score-manual data/manual_check.csv`.

## Full crawl and final files
```
npm run crawl                      # safe to stop and restart, it resumes
python label.py --k 3              # use the K you chose
```
- data/dataset.csv: everything (keeps the "uncertain" rows and all columns).
- data/features.csv: model-ready (threat vs safe only, leakage columns removed).
  Use `group_domain` only as the GroupKFold key. Never use domain, tranco_rank, hits_*, label_rule or load_ms as inputs.
  Do a second run without the net_* columns (listed by label.py) to show the model uses more than request counts.
- data/crawl_meta.json and data/seeds_meta.json: put these facts in your report (browser version, dates, no consent
  banners clicked, scrolling only, Tranco file checksum).

## Known limits to state in the report
- Never clicks, so geolocation calls are always "unprompted" and user_gesture is not a feature here.
- Consent banners are not clicked, so some EU-style sites load fewer trackers. Crawl location: pass `--location "City, Country"`.
- Web workers and service workers are not instrumented. Hooks can be detected by sites.
- Direct storage property access (localStorage.key = ...) is not counted.
- Headless Chromium may be treated differently from a real browser.
- Lists identify domains, not intent: the label means "contacted known trackers", not proof of data theft.
- Homepages only, 4 parallel browsers, 0.5 s pause per site. Check your university's rules on crawling.
