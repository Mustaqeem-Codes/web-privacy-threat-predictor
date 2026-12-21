# Running the Step E5 Parity Harness

1. **Run the research crawler on the 20 sites:**
   ```bash
   node crawler.js --seeds extension/test/parity-sites.csv --out data/parity_crawler.jsonl --dwell 15000 --concurrency 2
