#!/usr/bin/env python3
"""Rebuilds the real-market data behind the Pakka Investor course.

Writes data/investor/market.js (yearly and monthly series, company results)
and data/investor/candles.js (daily price bars).

Sources: Yahoo Finance (index and share prices, company results as filed) and
mfapi.in (AMFI mutual fund NAVs).

CUTOFF matters: SEBI asks stock market educators to use price data at least 30
days old (circular of 8 May 2026). Keep it well in the past.

    python3 scripts/investor_data.py
"""
import json, os, time, urllib.parse, urllib.request
from datetime import date, datetime

CUTOFF = "2026-08-31"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "investor")
assert (date.today() - date.fromisoformat(CUTOFF)).days >= 30, "CUTOFF must be at least 30 days ago"

def get(url):
    for i in range(3):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=40))
        except Exception:
            if i == 2: raise
            time.sleep(2)

def bars(sym, rng, itv):
    u = "https://query1.finance.yahoo.com/v8/finance/chart/%s?range=%s&interval=%s" % (urllib.parse.quote(sym), rng, itv)
    r = get(u)["chart"]["result"][0]
    q = r["indicators"]["quote"][0]
    out = []
    for t, o, h, l, c, v in zip(r["timestamp"], q["open"], q["high"], q["low"], q["close"], q["volume"]):
        d = time.strftime("%Y-%m-%d", time.gmtime(t + 19800))
        if None not in (o, h, l, c) and d <= CUTOFF: out.append((d, o, h, l, c, v or 0))
    return out

def monthly(rows):
    m = {}
    for d, c in rows: m[d[:7]] = c
    return m

def yearend(m):
    y = {}
    for k in sorted(m):
        if k[5:] == "12": y[int(k[:4])] = m[k]
    return y

def nav(code):
    j = get("https://api.mfapi.in/mf/%d" % code)
    rows = sorted((datetime.strptime(x["date"], "%d-%m-%Y").strftime("%Y-%m-%d"), float(x["nav"])) for x in j["data"] if float(x["nav"]) > 0)
    return j["meta"]["scheme_name"], monthly([r for r in rows if r[0] <= CUTOFF])

market = {"cutoff": CUTOFF}

# ---- yearly returns, %, calendar years ----
def yr(m):
    y = yearend(m); k = sorted(y)
    return {b: round((y[b] / y[a] - 1) * 100, 1) for a, b in zip(k, k[1:]) if b == a + 1}
px = lambda s: monthly([(r[0], r[4]) for r in bars(s, "max", "1mo")])
sensex, small = px("^BSESN"), px("NIFTYSMLCAP250.NS")
usd, inr = px("GC=F"), px("INR=X")
gold = {k: usd[k] * inr[k] for k in usd if k in inr}
# Gold in rupees: world price x exchange rate up to 2009, then a real gold ETF (no gaps)
g = yr(gold); g = {k: v for k, v in g.items() if k <= 2009}; g.update(yr(px("GOLDBEES.NS")))
market["year"] = {"sensex": yr(sensex), "small": yr(small), "gold": g}

# ---- mutual fund NAVs, month-end, Direct and Regular from Jan 2013 ----
FUNDS = {"uti": (120716, 100822), "sbi": (119598, 103504), "icici": (120586, 108466), "hdfcmid": (118989, 105758),
         "nipponsml": (118778, 113177), "hdfcbond": (118987, 113070), "sbigold": (119788, 115676),
         "franklin": (118531, 100471), "dsp": (119250, 101635)}
months = ["%d-%02d" % (y, m) for y in range(2013, 2027) for m in range(1, 13) if "2013-01" <= "%d-%02d" % (y, m) <= CUTOFF[:7]]
market["months"] = months; market["fund"] = {}
for k, (d, r) in FUNDS.items():
    nd, md = nav(d); nr, mr = nav(r)
    market["fund"][k] = {"name": nd.split(" - ")[0].split("(")[0].strip().title().replace("Sbi", "SBI").replace("Uti", "UTI").replace("Icici", "ICICI").replace("Hdfc", "HDFC").replace("Dsp", "DSP"),
                         "d": [round(md[m], 3) for m in months], "r": [round(mr[m], 3) for m in months]}
    if k == "uti": market["year"]["nifty"] = yr(mr)   # a real index fund, dividends in, costs out

# ---- long monthly price stories ----
market["story"] = {}
for k, s in {"yes": "YESBANK.NS", "idea": "IDEA.NS", "titan": "TITAN.NS", "asian": "ASIANPAINT.NS", "nifty": "^NSEI"}.items():
    m = px(s); ks = [x for x in sorted(m) if x >= "2008-01"]
    market["story"][k] = {"from": ks[0], "c": [round(m[x], 1) for x in ks]}

# ---- company results, Rs crore ----
ROWS = {"rev": "OperatingRevenue", "cogs": "CostOfRevenue", "op": "OperatingIncome", "dep": "ReconciledDepreciation", "int": "InterestExpense",
        "pbt": "PretaxIncome", "tax": "TaxProvision", "unusual": "TotalUnusualItems", "ni": "NetIncome", "assets": "TotalAssets", "eq": "StockholdersEquity",
        "debt": "TotalDebt", "ca": "CurrentAssets", "cl": "CurrentLiabilities", "inv": "Inventory", "rec": "AccountsReceivable",
        "cfo": "OperatingCashFlow", "capex": "CapitalExpenditure", "div": "CashDividendsPaid", "shares": "OrdinarySharesNumber"}
FIRMS = {"ASIANPAINT": "Asian Paints", "TITAN": "Titan", "ITC": "ITC", "HINDUNILVR": "Hindustan Unilever", "MARUTI": "Maruti Suzuki", "TCS": "TCS", "IDEA": "Vodafone Idea"}
market["firm"] = {}
daily = {}
for s, n in FIRMS.items():
    u = "https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/%s.NS?symbol=%s.NS&type=%s&period1=1493590000&period2=%d" % (s, s, ",".join("annual" + v for v in ROWS.values()), int(time.time()))
    f = {"name": n, "fy": ["FY23", "FY24", "FY25", "FY26"]}
    for r in get(u)["timeseries"]["result"]:
        t = r["meta"]["type"][0]; key = [k for k, v in ROWS.items() if "annual" + v == t][0]
        d = {x["asOfDate"][2:4]: x["reportedValue"]["raw"] / 1e7 for x in r.get(t, []) if x}
        f[key] = [round(d[y], 2 if key == "shares" else 0) if y in d else None for y in ("23", "24", "25", "26")]
    daily[s] = bars(s + ".NS", "5y", "1d")
    f["px"] = []
    for y in ("2023", "2024", "2025", "2026"):
        f["px"].append(round([b for b in daily[s] if b[0] <= y + "-03-31"][-1][4], 1))
    market["firm"][s] = f

json.dump(market, open(os.path.join(OUT, "_m.json"), "w"))
with open(os.path.join(OUT, "market.js"), "w") as o: o.write("/* Generated by scripts/investor_data.py. Do not edit by hand. */\nwindow.MARKET=" + json.dumps(market, separators=(",", ":")) + ";\n")
os.remove(os.path.join(OUT, "_m.json"))

# ---- daily bars: prices x10 as whole numbers, close stored as change, o/h/l relative to close ----
C = {}
for s, n in {"ASIANPAINT": "Asian Paints", "TITAN": "Titan", "ITC": "ITC", "HINDUNILVR": "Hindustan Unilever", "MARUTI": "Maruti Suzuki", "TCS": "TCS", "INFY": "Infosys",
             "HDFCBANK": "HDFC Bank", "SBIN": "State Bank of India", "RELIANCE": "Reliance Industries", "LT": "Larsen & Toubro", "TATASTEEL": "Tata Steel", "BHARTIARTL": "Bharti Airtel", "PAYTM": "Paytm", "^NSEI": "Nifty 50"}.items():
    b = daily.get(s) or bars(s if s[0] == "^" else s + ".NS", "5y", "1d")
    mul = 10 if b[-1][4] > 400 else 100
    p = 0; rows = []
    vm = max(x[5] for x in b) or 1
    for d, o_, h, l, c, v in b:
        c_ = round(c * mul); rows += [c_ - p, round(o_ * mul) - c_, round(h * mul) - c_, round(l * mul) - c_, round(v / vm * 999)]; p = c_
    C[s] = {"n": n, "m": mul, "d": rows, "t": [x[0] for x in b][0]}
    C[s]["dates"] = None
    C.setdefault("_d", {})[s] = [x[0] for x in b]
ref = C["_d"]["TCS"]
for s in list(C):
    if s == "_d": continue
    C[s].pop("dates"); C[s].pop("t")
    if C["_d"][s] != ref: C[s]["days"] = C["_d"][s]
C.pop("_d")
with open(os.path.join(OUT, "candles.js"), "w") as o: o.write("/* Generated by scripts/investor_data.py. Do not edit by hand. */\nwindow.CANDLES=" + json.dumps({"days": ref, "s": C}, separators=(",", ":")) + ";\n")
print("done", {f: os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)})
