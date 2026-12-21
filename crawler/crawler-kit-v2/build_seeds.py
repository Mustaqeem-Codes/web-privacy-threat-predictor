"""Builds data/seeds.csv (stratified Tranco sample) and one list file per Disconnect category.

Run:  python build_seeds.py [--seed 42] [--extra extra_sites.txt] [--exclude exclude.txt]
Needs internet (run it on your own machine).

Outputs
  data/seeds.csv                 domain,rank,source
  data/seeds_meta.json           download time and SHA-256 of the Tranco file (record this in your report)
  data/blocklists/<Category>.txt one domain per line, used ONLY for labeling in label.py
"""
import argparse, csv, hashlib, io, json, os, random, re, datetime, urllib.request, zipfile

TRANCO_URL = "https://tranco-list.eu/top-1m.csv.zip"
DISCONNECT_URL = ("https://raw.githubusercontent.com/disconnectme/"
                  "disconnect-tracking-protection/master/services.json")
STRATA = [(1, 1000, 500), (1001, 10000, 700), (10001, 100000, 700)]  # (rank_from, rank_to, how many)
DOMAIN_RE = re.compile(r"^[a-z0-9.-]+\.[a-z]{2,}$")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "student-research-crawler"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def collect_domains(node, out):
    """Walk list entries; values are domain lists, dict KEYS (company names, homepage URLs) are skipped."""
    if isinstance(node, str):
        if DOMAIN_RE.match(node):
            out.add(node)
    elif isinstance(node, list):
        for x in node:
            collect_domains(x, out)
    elif isinstance(node, dict):
        for v in node.values():
            collect_domains(v, out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--extra", help="text file, one domain per line, added with source=extra")
    ap.add_argument("--exclude", help="text file, one domain per line, never crawled (adult, illegal, sensitive)")
    a = ap.parse_args()
    random.seed(a.seed)
    os.makedirs("data/blocklists", exist_ok=True)

    excluded = set()
    if a.exclude and os.path.exists(a.exclude):
        excluded = {l.strip().lower() for l in open(a.exclude) if l.strip()}
        print(f"Excluding {len(excluded)} domains from {a.exclude}")

    print("Downloading Tranco list...")
    raw = get(TRANCO_URL)
    z = zipfile.ZipFile(io.BytesIO(raw))
    rows = z.read(z.namelist()[0]).decode().splitlines()
    ranked = []
    for line in rows[:100000]:
        rank, dom = line.split(",", 1)
        dom = dom.strip().lower()
        if dom not in excluded:
            ranked.append((int(rank), dom))

    seeds = []
    for lo, hi, n in STRATA:
        pool = [r for r in ranked if lo <= r[0] <= hi]
        for rank, dom in random.sample(pool, min(n, len(pool))):
            seeds.append({"domain": dom, "rank": rank, "source": f"tranco_{lo}_{hi}"})

    if a.extra and os.path.exists(a.extra):
        have = {s["domain"] for s in seeds}
        for line in open(a.extra):
            d = line.strip().lower()
            if d and d not in have and d not in excluded:
                seeds.append({"domain": d, "rank": "", "source": "extra"})

    random.shuffle(seeds)
    with open("data/seeds.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["domain", "rank", "source"])
        w.writeheader()
        w.writerows(seeds)
    with open("data/seeds_meta.json", "w") as f:
        json.dump({"downloaded_at_utc": datetime.datetime.utcnow().isoformat() + "Z", "tranco_url": TRANCO_URL,
                   "tranco_zip_sha256": hashlib.sha256(raw).hexdigest(), "random_seed": a.seed,
                   "strata": STRATA, "n_seeds": len(seeds), "n_excluded_list": len(excluded)}, f, indent=2)
    print(f"Wrote data/seeds.csv with {len(seeds)} domains (+ data/seeds_meta.json)")

    print("Downloading Disconnect tracker list (used ONLY for labeling)...")
    try:
        data = json.loads(get(DISCONNECT_URL))
        cats = data.get("categories", {})
        print("Categories found:", list(cats.keys()))
        for cat, entries in cats.items():
            doms = set()
            collect_domains(entries, doms)
            with open(f"data/blocklists/{cat}.txt", "w") as f:
                f.write("\n".join(sorted(doms)) + "\n")
            print(f"  {cat}: {len(doms)} domains")
        if not any(c.lower().startswith("fingerprinting") for c in cats):
            print("WARNING: no category starting with 'Fingerprinting' in this file. label.py will use only "
                  "Advertising/Analytics. Look for a fingerprinting domain list and save it as "
                  "data/blocklists/Fingerprinting.txt (one domain per line).")
    except Exception as e:
        print("Could not download Disconnect list:", e)
        print("Put one domain-per-line files named Advertising.txt, Analytics.txt, Fingerprinting.txt, ... "
              "into data/blocklists/")


if __name__ == "__main__":
    main()
