import json
import urllib.error
import urllib.request

import pandas as pd

URL = "http://127.0.0.1:8000/predict"
cols = json.load(open("models/rf_all_v1.json"))["feature_columns"]
df = pd.read_csv("../data/dataset.csv").fillna(0)


def post(payload):
    req = urllib.request.Request(URL, data=json.dumps(payload).encode(),
                                 headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


names = {0: "safe", 1: "suspicious", 2: "threat"}
for y3 in (0, 1, 2):
    row = df[df["y3"] == y3].sample(1, random_state=3).iloc[0]
    status, out = post({"features": {c: float(row[c]) for c in cols}})
    print(f"\n{row['domain']}  true={names[y3]}  HTTP {status}")
    print("verdict:", out["verdict"], "| probabilities:", out["probabilities"], "| unsure:", out["uncertain"])
    for r in out["reasons"]:
        print("   ", r["feature"], r["value"], r["impact"], r["direction"])

broken = {c: float(row[c]) for c in cols}
del broken[cols[0]]
broken[cols[1]] = -5
status, out = post({"features": broken})
print("\nbroken request -> HTTP", status, json.dumps(out))
