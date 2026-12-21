"""Build a large, stratified Tranco seed set and Disconnect category lists.

Run from the project directory:
  python build_seeds.py --max-domains 35000 --seed 42

Outputs data/seeds.csv, data/seeds_meta.json and data/blocklists/*.txt.
Disconnect lists are for downstream labeling only; they do not filter the crawl.
"""
import argparse
import csv
import datetime
import hashlib
import io
import json
import os
import random
import re
import urllib.request
import zipfile

TRANCO_URL = "https://tranco-list.eu/top-1m.csv.zip"
DISCONNECT_URL = ("https://raw.githubusercontent.com/disconnectme/"
                  "disconnect-tracking-protection/master/services.json")
DOMAIN_RE = re.compile(r"^[a-z0-9.-]+\.[a-z]{2,}$")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "student-research-crawler/3.0"})
    with urllib.request.urlopen(req, timeout=120) as response:
        return response.read()


def collect_domains(node, out):
    if isinstance(node, str):
        value = node.strip().lower()
        if DOMAIN_RE.fullmatch(value):
            out.add(value)
    elif isinstance(node, list):
        for item in node:
            collect_domains(item, out)
    elif isinstance(node, dict):
        for value in node.values():
            collect_domains(value, out)


def allocate(total):
    # Keep a meaningful top-domain stratum while sampling broadly through the top 1m.
    weights = [0.015, 0.075, 0.26, 0.65]
    ranges = [(1, 1000), (1001, 10000), (10001, 100000), (100001, 1000000)]
    counts = [int(total * w) for w in weights]
    counts[-1] += total - sum(counts)
    return [(lo, hi, n) for (lo, hi), n in zip(ranges, counts)]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--max-domains", type=int, default=35000)
    parser.add_argument("--extra", help="Optional text file: one additional domain per line")
    parser.add_argument("--exclude", help="Optional text file: one excluded domain per line")
    args = parser.parse_args()
    if not 1000 <= args.max_domains <= 100000:
        parser.error("--max-domains must be between 1,000 and 100,000")
    random.seed(args.seed)
    os.makedirs("data/blocklists", exist_ok=True)

    excluded = set()
    if args.exclude and os.path.exists(args.exclude):
        with open(args.exclude, encoding="utf-8") as stream:
            excluded = {line.strip().lower() for line in stream if line.strip()}
        print(f"Excluded domains: {len(excluded)}")

    print("Downloading Tranco top-1m list...")
    raw = get(TRANCO_URL)
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        member = archive.namelist()[0]
        rows = archive.read(member).decode("utf-8-sig").splitlines()

    pools = {i: [] for i in range(4)}
    bounds = [(1, 1000), (1001, 10000), (10001, 100000), (100001, 1000000)]
    for line in rows:
        try:
            rank_text, domain = line.split(",", 1)
            rank, domain = int(rank_text), domain.strip().lower()
        except ValueError:
            continue
        if domain in excluded or not DOMAIN_RE.fullmatch(domain):
            continue
        for index, (lo, hi) in enumerate(bounds):
            if lo <= rank <= hi:
                pools[index].append((rank, domain))
                break

    strata = allocate(args.max_domains)
    seeds, used = [], set()
    for index, (lo, hi, wanted) in enumerate(strata):
        chosen = random.sample(pools[index], min(wanted, len(pools[index])))
        for rank, domain in chosen:
            if domain not in used:
                seeds.append({"domain": domain, "rank": rank, "source": f"tranco_{lo}_{hi}"})
                used.add(domain)

    if args.extra and os.path.exists(args.extra):
        with open(args.extra, encoding="utf-8") as stream:
            for line in stream:
                domain = line.strip().lower()
                if DOMAIN_RE.fullmatch(domain) and domain not in used and domain not in excluded:
                    seeds.append({"domain": domain, "rank": "", "source": "extra"})
                    used.add(domain)

    random.shuffle(seeds)
    with open("data/seeds.csv", "w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=["domain", "rank", "source"])
        writer.writeheader()
        writer.writerows(seeds)

    meta = {
        "downloaded_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "tranco_url": TRANCO_URL,
        "tranco_zip_sha256": hashlib.sha256(raw).hexdigest(),
        "random_seed": args.seed,
        "strata": strata,
        "n_seeds": len(seeds),
        "n_excluded_list": len(excluded),
        "sampling_frame": "Tranco top 1,000,000",
    }
    with open("data/seeds_meta.json", "w", encoding="utf-8") as stream:
        json.dump(meta, stream, indent=2)
    print(f"Wrote {len(seeds):,} domains to data/seeds.csv")
    print("Strata:", strata)

    print("Downloading Disconnect tracker categories (labeling only)...")
    try:
        payload = json.loads(get(DISCONNECT_URL))
        categories = payload.get("categories", {})
        print("Categories:", ", ".join(categories))
        for category, entries in categories.items():
            domains = set()
            collect_domains(entries, domains)
            safe_name = re.sub(r"[^A-Za-z0-9_.-]+", "_", category)
            with open(f"data/blocklists/{safe_name}.txt", "w", encoding="utf-8") as stream:
                stream.write("\n".join(sorted(domains)) + ("\n" if domains else ""))
            print(f"  {category}: {len(domains):,}")
    except Exception as error:
        print(f"WARNING: Could not download Disconnect lists: {error}")
        print("Existing data/blocklists files were left untouched.")


if __name__ == "__main__":
    main()
