"""Turns data/raw_v2.jsonl into data/dataset.csv (everything) and data/features.csv (model-ready).

Run:   python label.py [--k 3]
Check: python label.py --score-manual data/manual_check.csv      (after you fill manual_label)

LABEL DESIGN (v2)
  The target comes from WHO the page talked to (domain lists), the features describe WHAT the page did
  (behavior counts). They are different sources of information.
    threat    : the page contacted >= 1 third-party domain from a Fingerprinting list, OR
                >= K distinct third-party domains from Fingerprinting + Advertising + Analytics lists
    safe      : the page contacted no third-party domain from ANY list
    uncertain : everything in between (kept in dataset.csv, left out of features.csv)
  K defaults to 3. This script prints how common threat/safe would be for K = 1..6, so choose K
  from those numbers and write the choice and the reason in your report.

  label_rule (canvas/audio/font/webgl/geolocation rules) is NOT the target. It is kept only to cross-check
  the list label. Never train on it, and never train on the columns it is built from AND report that as
  the main result without also reporting the run without them.
"""
import argparse, glob, os
import numpy as np
import pandas as pd

META_KEYS = ["domain", "tranco_rank", "source", "crawled_at", "status", "error", "load_ms", "http_status",
             "final_url", "final_domain", "redirected", "used_www", "title", "text_len", "page_quality"]

HOOK_COLS = ["canvas_toDataURL", "canvas_toBlob", "canvas_getImageData", "canvas_text_draw", "canvas_measureText",
             "canvas_text_before_read", "webgl_getParameter", "webgl_getExtension", "webgl_readPixels",
             "webgl_debug_renderer", "audio_oscillator", "audio_analyser", "audio_offline",
             "nav_hardwareConcurrency", "nav_deviceMemory", "nav_plugins", "nav_languages", "screen_reads",
             "geo_calls", "geo_pre_gesture", "notif_requests", "media_requests", "ls_get", "ls_set", "ss_get",
             "ss_set", "cookie_writes", "cookie_reads", "idb_open", "beacon_calls", "beacon_bytes", "fetch_calls",
             "xhr_calls", "first_api_ms", "user_gesture"]
# The crawler never clicks, so user_gesture is always 0 and geo_pre_gesture equals geo_calls: not features here.
NOT_FEATURES_IN_CRAWL = ["user_gesture", "geo_pre_gesture"]
TP_COLS = ["tp_canvas_reads", "tp_canvas_text", "tp_measureText", "tp_webgl_debug", "tp_audio",
           "tp_beacon_calls", "tp_storage_ops", "tp_geo_calls"]
NET_COLS = ["net_req_total", "net_req_third", "net_post_third", "net_post_bytes_third", "net_pixel_req",
            "net_script_req", "net_script_req_third", "net_img_req_third", "net_unique_third", "net_third_ratio"]
PAGE_COLS = ["page_n_scripts", "page_n_inline", "page_inline_chars", "page_n_iframes", "page_n_links",
             "page_inline_ratio"]
FRAME_COLS = ["frames_n", "frames_third"]
FEATURES = ([c for c in HOOK_COLS if c not in NOT_FEATURES_IN_CRAWL] + ["has_api_calls"] + TP_COLS + FRAME_COLS
            + PAGE_COLS + NET_COLS)
STRICT_PREFIXES = ("fingerprinting", "advertising", "analytics")


def load(path):
    import json
    rows = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                r = json.loads(line)
            except json.JSONDecodeError:
                continue
            flat = {k: r.get(k) for k in META_KEYS}
            for k, v in (r.get("pt") or {}).items():
                flat[k] = v
            for k, v in (r.get("tp") or {}).items():
                flat[k] = v
            for k, v in (r.get("page") or {}).items():
                flat["page_" + k] = v
            for k, v in (r.get("net") or {}).items():
                flat["net_" + k] = v
            for k, v in (r.get("frames") or {}).items():
                flat["frames_" + k] = v
            flat["_reqs"] = r.get("reqs") or {}
            rows.append(flat)
    return pd.DataFrame(rows)


def load_lists(folder):
    lists = {}
    for p in glob.glob(os.path.join(folder, "*.txt")):
        name = os.path.basename(p)[:-4].lower()
        with open(p, encoding="utf-8") as f:
            lists[name] = {l.strip().lower() for l in f if l.strip()}
    return lists


def suffixes(host):
    parts = host.lower().split(".")
    return [".".join(parts[i:]) for i in range(len(parts) - 1)]  # a.b.com -> a.b.com, b.com


def listed(host, s):
    return any(x in s for x in suffixes(host))


def evaluate(reqs, lists):
    third = [h for h, o in reqs.items() if o.get("third")]
    fp, strict, anyl = set(), set(), set()
    for h in third:
        for cat, s in lists.items():
            if listed(h, s):
                anyl.add(h)
                if cat.startswith("fingerprinting"):
                    fp.add(h)
                if cat.startswith(STRICT_PREFIXES):
                    strict.add(h)
    examples = ";".join(sorted(strict)[:5])
    return len(fp), len(strict), len(anyl), examples


def rules(df):
    comp = {
        "canvas": (df["canvas_text_before_read"] > 0) & ((df["canvas_toDataURL"] + df["canvas_getImageData"]) > 0),
        "audio": ((df["audio_oscillator"] > 0) & (df["audio_analyser"] > 0)) | (df["audio_offline"] > 0),
        "fonts": df["canvas_measureText"] >= 50,
        "webgl": (df["webgl_debug_renderer"] > 0) & (df["webgl_getParameter"] >= 20),
        "geo": df["geo_calls"] > 0,  # the crawler never clicks, so every call is unprompted
    }
    return comp


def score_manual(path):
    m = pd.read_csv(path)
    m["manual_label"] = m["manual_label"].astype(str).str.strip().str.lower()
    m = m[m["manual_label"].isin(["threat", "safe"])]
    if m.empty:
        print("No rows with manual_label = threat or safe yet.")
        return
    for lab in ["threat", "safe", "uncertain"]:
        sub = m[m["label"] == lab]
        if len(sub):
            print(f"auto label {lab:9s}: {len(sub)} checked | manual threat={int((sub.manual_label == 'threat').sum())}"
                  f"  manual safe={int((sub.manual_label == 'safe').sum())}")
    dec = m[m["label"].isin(["threat", "safe"])]
    if len(dec):
        print(f"\nAgreement on threat/safe rows: {(dec.label == dec.manual_label).mean():.1%} of {len(dec)}")
    print("If 'uncertain' rows are mostly one manual class, move K accordingly.")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default="data/raw_v2.jsonl")
    ap.add_argument("--out", default="data/dataset.csv")
    ap.add_argument("--features-out", default="data/features.csv")
    ap.add_argument("--lists", default="data/blocklists")
    ap.add_argument("--k", type=int, default=3)
    ap.add_argument("--keep-all", action="store_true", help="do not drop block/error/tiny pages")
    ap.add_argument("--manual-n", type=int, default=100)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--score-manual")
    a = ap.parse_args()

    if a.score_manual:
        return score_manual(a.score_manual)

    df = load(a.raw)
    if df.empty:
        return print("No rows in", a.raw)
    print("Crawl status:\n" + df["status"].value_counts().to_string())
    ok = df[df["status"] == "ok"].copy()
    print("\nPage quality among status=ok:\n" + ok["page_quality"].value_counts(dropna=False).to_string())
    if not a.keep_all:
        ok = ok[ok["page_quality"] == "ok"].copy()
    print(f"\nRows kept: {len(ok)} of {len(df)} attempted ({len(ok) / len(df):.0%})")
    if ok.empty:
        return print("Nothing left after filtering.")

    for c in HOOK_COLS + TP_COLS + FRAME_COLS + PAGE_COLS[:-1] + NET_COLS[:-1]:
        if c not in ok.columns:
            ok[c] = 0
    num = [c for c in ok.select_dtypes("number").columns if c != "first_api_ms"]
    ok[num] = ok[num].fillna(0)

    ok["first_api_ms"] = ok["first_api_ms"].where(ok["first_api_ms"] >= 0, np.nan)  # -1 means "never called"
    ok["has_api_calls"] = ok["first_api_ms"].notna().astype(int)
    ok["net_third_ratio"] = ok["net_req_third"] / ok["net_req_total"].clip(lower=1)
    ok["page_inline_ratio"] = ok["page_n_inline"] / ok["page_n_scripts"].clip(lower=1)

    # ---- behavioral rules (cross-check only) ----
    comp = rules(ok)
    print("\nRule components (rows firing):", {k: int(v.sum()) for k, v in comp.items()})
    ok["label_rule"] = np.any(np.vstack([v.values for v in comp.values()]), axis=0).astype(int)
    ok["rules_fired"] = [",".join(k for k, v in comp.items() if v.iloc[i]) for i in range(len(ok))]

    # ---- list-based evidence ----
    lists = load_lists(a.lists)
    if not lists:
        raise SystemExit(f"No list files in {a.lists}. Run build_seeds.py first.")
    if not any(c.startswith("fingerprinting") for c in lists):
        print("WARNING: no Fingerprinting list found; threat will rely on Advertising/Analytics only.")
    print("Lists loaded:", {c: len(s) for c, s in lists.items()})
    ev = [evaluate(r, lists) for r in ok["_reqs"]]
    ok["hits_fp"] = [e[0] for e in ev]
    ok["hits_strict"] = [e[1] for e in ev]
    ok["hits_any"] = [e[2] for e in ev]
    ok["listed_examples"] = [e[3] for e in ev]

    print("\nPrevalence by threshold (choose K from this):")
    n = len(ok)
    print(f"  any list contact           : {(ok.hits_any >= 1).mean():.1%}")
    print(f"  fingerprinting-list contact: {(ok.hits_fp >= 1).mean():.1%}")
    for k in range(1, 7):
        thr = ((ok.hits_fp >= 1) | (ok.hits_strict >= k))
        print(f"  K={k}: threat {thr.mean():.1%} ({int(thr.sum())} rows) | safe {(ok.hits_any == 0).mean():.1%}")

    ok["label"] = np.where((ok.hits_fp >= 1) | (ok.hits_strict >= a.k), "threat",
                           np.where(ok.hits_any == 0, "safe", "uncertain"))
    ok["label_source"] = "list"
    ok["y"] = ok["label"].map({"threat": 1, "safe": 0})
    print(f"\nLabels with K={a.k}:\n" + ok["label"].value_counts().to_string())
    print("\nCross-check, behavior rule vs list label (rows):")
    print(pd.crosstab(ok["label_rule"], ok["label"]).to_string())

    # ---- outputs ----
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    full = ok.drop(columns=["_reqs"])
    full.to_csv(a.out, index=False)
    feats = full[full["label"].isin(["threat", "safe"])].copy()
    cols = [c for c in FEATURES if c in feats.columns]
    feats = feats[["domain", "label", "y"] + cols].rename(columns={"domain": "group_domain"})
    feats.to_csv(a.features_out, index=False)
    print(f"\nWrote {a.out} ({len(full)} rows) and {a.features_out} ({len(feats)} rows, {len(cols)} features)")
    print("features.csv: use group_domain ONLY as the GroupKFold key, never as a feature. NaN in first_api_ms is intended.")
    print("For the ablation without network evidence, also drop these columns:", NET_COLS)

    # ---- manual check sample (stratified) ----
    per = max(1, a.manual_n // 3)
    parts = [full[full.label == lab].sample(min(per, int((full.label == lab).sum())), random_state=a.seed)
             for lab in ["threat", "safe", "uncertain"] if (full.label == lab).any()]
    m = pd.concat(parts)[["domain", "final_url", "title", "label", "hits_fp", "hits_strict", "listed_examples",
                          "rules_fired", "label_rule"]].copy()
    m["manual_label"] = ""
    m["notes"] = ""
    mpath = os.path.join(os.path.dirname(a.out) or ".", "manual_check.csv")
    m.to_csv(mpath, index=False)
    print(f"Wrote {mpath} ({len(m)} rows). Fill manual_label with threat or safe, then run --score-manual.")


if __name__ == "__main__":
    main()
