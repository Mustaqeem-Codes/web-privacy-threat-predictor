# Multi-page privacy crawler (v3 collection pipeline)

## What changed
- One JSONL row represents one page, not one domain.
- Up to four same-site pages are collected per domain (homepage first).
- Each page is appended and `fsync`'d immediately after collection.
- Resume identity is `record_id` (domain + canonical page URL), not domain alone.
- Completed page URLs and discovered internal links are reconstructed from the JSONL file on restart.
- A torn final JSONL line is discarded on startup; completed lines remain intact.
- Existing instrumentation counters and the nested raw record groups (`pt`, `tp`, `page`, `net`, `frames`, `reqs`) are retained.
- Query strings and fragments are removed from discovered URLs to avoid collecting session IDs and tracking tokens as page identities.

## Files
Replace your existing `crawler.js` and `build_seeds.py` with these versions. Keep your existing `instrumentation.js` in the same project folder; it is intentionally not modified.

## Install
```bash
npm install
npx playwright install chromium
```

## Build the seed list
Run from the project root:
```bash
python build_seeds.py --max-domains 35000 --seed 42
```
This samples across the Tranco top 1 million. The Disconnect category lists are downloaded for later labeling only; they do not affect collection.

## Small pilot first
```bash
node crawler.js --seeds data/seeds.csv --out data/raw_pilot_v3.jsonl --limit 30 --max-pages 4 --concurrency 2 --dwell 1500
```
Inspect the JSONL and confirm that pages have different `page_url` / `record_id` values and that `pt`, `tp`, `net`, `frames`, and `reqs` are populated as expected.

## Main collection
```bash
node crawler.js --seeds data/seeds.csv --out data/raw_v3.jsonl --max-pages 4 --concurrency 8 --dwell 2500
```
Start with concurrency 8. If CPU/RAM remain comfortable and the pilot is stable, test 10–12. Do not jump straight to very high concurrency on a laptop. Re-run the exact same command after interruption; existing page records are skipped and unfinished pages continue.

## Important behavior
- `--limit` limits domains, not page rows.
- `--max-pages` is clamped to 1–4.
- `--dwell` is milliseconds per page and defaults to 2500.
- `--concurrency` is the number of domains being processed simultaneously.
- Ctrl+C stops after the current page has been saved. Re-run the same command to resume.
- Do not delete or rename `raw_v3.jsonl` between resume runs.
- Keep the same seed file and crawl options during a resume run for predictable page selection.
- No clicks, form submissions, consent acceptance, or synthetic observations are generated.

## Capacity planning
The upper bound is `number of seed domains × max pages`, but actual yield is lower because some sites block automation, fail, expose fewer internal links, or have low-quality pages. Measure the pilot's saved pages per minute before estimating the two-night target. Increase concurrency only after checking CPU, memory, and error rates.
