#!/usr/bin/env python3
"""Print the Whodunnit play stats. Reads the database directly; nothing is on the website.

  python3 scripts/whodunnit_stats.py                   everything
  python3 scripts/whodunnit_stats.py --days 7          games started in the last 7 days
  python3 scripts/whodunnit_stats.py --case rangmahal  one case
  python3 scripts/whodunnit_stats.py --csv games.csv   also save every game to a file
  python3 scripts/whodunnit_stats.py --local           test games from scripts/whodunnit_local.py

Needs KV_REST_API_URL and KV_REST_API_READ_ONLY_TOKEN, from the environment or .env.local.
"""
import argparse
import base64
import csv
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from collections import Counter
from datetime import datetime
from pathlib import Path
from statistics import mean, median

ROOT = Path(__file__).resolve().parent.parent
QUIET_MS = 10 * 60 * 1000  # no check-in for this long means they stopped
LOCKS = ["Lock 1", "Lock 2", "Lock 3", "Lock 4", "Lock 5", "Final question"]
OUTCOMES = {
    "solved": "Finished",
    "playing": "Playing now",
    "left": "Left partway",
    "failed": "Accused wrongly",
    "quit": "Gave up",
    "switched": "Started another game",
}
STOPPED = ("left", "quit", "switched")
OPEN_KINDS = {"leads": "leads", "ask": "questions"}  # cases with no locks: follow leads or ask questions


def settings():
    env = dict(os.environ)
    path = ROOT / ".env.local"
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            m = re.match(r"\s*(?:export\s+)?(\w+)\s*=\s*(.*?)\s*$", line)
            if m:
                env.setdefault(m.group(1), m.group(2).strip("\"'"))
    url = env.get("KV_REST_API_URL")
    token = env.get("KV_REST_API_READ_ONLY_TOKEN") or env.get("KV_REST_API_TOKEN")
    if not url or not token:
        sys.exit("No database settings found. Put KV_REST_API_URL and KV_REST_API_READ_ONLY_TOKEN in .env.local (see README).")
    return url, token


def load(local):
    url, token = ("http://127.0.0.1:8792", "local") if local else settings()
    req = urllib.request.Request(
        url,
        data=json.dumps(["HVALS", "whodunnit:plays"]).encode(),
        headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as res:
            rows = json.load(res)["result"]
    except urllib.error.HTTPError as e:
        sys.exit("The database refused the request (%s). Check the values in .env.local." % e.code)
    except OSError as e:
        if local:
            sys.exit("The local server isn't running. Start it with: python3 scripts/whodunnit_local.py")
        sys.exit("Could not reach the database: %s" % e)
    now = time.time() * 1000
    plays = [json.loads(r) for r in rows]
    for p in plays:
        quiet = p["status"] == "playing" and now - p["lastSeen"] > QUIET_MS
        p["outcome"] = "left" if quiet else p["status"]
        p.setdefault("kind", "locks")
        p.setdefault("path", [])
    return sorted(plays, key=lambda p: -p["startedAt"])


def titles():
    found = {}
    for name in ("whodunnit.js", "whodunnit-more.js"):
        js = (ROOT / "data" / name).read_text(encoding="utf-8")
        blob = re.search(r'WHODUNNIT_\w+="([^"]+)"', js).group(1)
        found.update({g["id"]: g["title"] for g in json.loads(base64.b64decode(blob))})
    return found


def when(ms):
    return datetime.fromtimestamp(ms / 1000).strftime("%d %b %Y %H:%M")


def mins(seconds):
    return "%d min" % round(seconds / 60)


def share(part, whole):
    return "%d%%" % round(100 * part / whole)


def average(values):
    return "%.1f" % mean(values) if values else "-"


def typical(plays):
    done = [p["played"] for p in plays if p["outcome"] == "solved"]
    return mins(median(done)) if done else "-"


def stopped_at(p):
    return "" if p["outcome"] == "playing" else when(p["lastSeen"])


def level(p):
    if p["kind"] in OPEN_KINDS:
        return "-"
    return "Newcomer" if p["mode"] == "new" else "Seasoned"


def progress(p):
    if p["kind"] in OPEN_KINDS:
        return "%d %s" % (len(p["path"]), OPEN_KINDS[p["kind"]])
    return "%d of %d locks" % (p["solved"], len(p["detail"]))


def table(head, rows):
    rows = [[str(c) for c in r] for r in rows]
    widths = [max(len(r[i]) for r in [head] + rows) for i in range(len(head))]
    for r in [head, ["-" * w for w in widths]] + rows:
        print("  ".join(c.ljust(w) for c, w in zip(r, widths)).rstrip())


def report(plays, names, show):
    total = len(plays)
    done = [p for p in plays if p["outcome"] == "solved"]
    gone = [p for p in plays if p["outcome"] in STOPPED]
    outcomes = Counter(p["outcome"] for p in plays)

    print("Games started    %d, from %d browsers" % (total, len({p["browser"] for p in plays})))
    for key, label in OUTCOMES.items():
        print("  %-20s %d (%s)" % (label, outcomes[key], share(outcomes[key], total)))
    print("Hints per game   %s (%s in finished games)" % (average([p["hints"] for p in plays]), average([p["hints"] for p in done])))
    print("Typical finish   %s of playing time (median)" % typical(plays))

    print("\nWHERE PEOPLE STOP (the lock each unfinished game had reached)")
    # A case has five locks or fewer, then a final question.
    reached = Counter(5 if p["solved"] >= len(p["detail"]) - 1 else p["solved"] for p in gone if p["kind"] not in OPEN_KINDS)
    for i, name in enumerate(LOCKS):
        print("  %-15s %3d %s" % (name, reached[i], "#" * reached[i]))

    print("\nBY CASE")
    rows = []
    for game, n in Counter(p["game"] for p in plays).most_common():
        mine = [p for p in plays if p["game"] == game]
        won = sum(p["outcome"] == "solved" for p in mine)
        rows.append([names.get(game, game), n, won, share(won, n), sum(p["outcome"] in STOPPED for p in mine),
                     average([p["hints"] for p in mine]), sum(p["reveals"] for p in mine), typical(mine)])
    table(["Case", "Started", "Finished", "Rate", "Stopped early", "Hints/game", "Solutions shown", "Typical finish"], rows)

    opened = [p for p in plays if p["kind"] in OPEN_KINDS]
    if opened:
        print("\nOPEN CASES (no locks)")
        rows = []
        for game in sorted({p["game"] for p in opened}):
            mine = [p for p in opened if p["game"] == game]
            used = [len(p["path"]) for p in mine if p["outcome"] in ("solved", "failed")]
            picks = Counter(x for p in mine for x in p["path"]).most_common(5)
            rows.append([names.get(game, game), OPEN_KINDS[mine[0]["kind"]], average(used),
                         sum(p["outcome"] == "failed" for p in mine), ", ".join("%s %d" % c for c in picks) or "-"])
        table(["Case", "Uses", "Before accusing", "Wrong accusations", "Most chosen (id, games)"], rows)

    print("\nLATEST GAMES (%d of %d)" % (min(show, total), total))
    table(["Started", "Stopped", "Case", "Level", "Result", "Progress", "Hints", "Solutions", "Wrong", "Played"],
          [[when(p["startedAt"]), stopped_at(p), names.get(p["game"], p["game"]), level(p),
            OUTCOMES[p["outcome"]], progress(p), p["hints"], p["reveals"], p["wrong"], mins(p["played"])] for p in plays[:show]])


def save(plays, names, path):
    head = ["id", "browser", "case", "level", "result", "started", "stopped", "playing_seconds", "penalty_seconds",
            "hints", "solutions_shown", "wrong_guesses", "locks_opened", "type", "chosen"]
    for name in ["lock1", "lock2", "lock3", "lock4", "lock5", "final"]:
        head += [name + "_seconds", name + "_hints", name + "_wrong"]
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        out = csv.writer(f)
        out.writerow(head)
        for p in plays:
            row = [p["id"], p["browser"], names.get(p["game"], p["game"]), level(p),
                   OUTCOMES[p["outcome"]], when(p["startedAt"]), stopped_at(p), p["played"], p["penalty"],
                   p["hints"], p["reveals"], p["wrong"], p["solved"], p["kind"], " ".join(p["path"])]
            # The last step is always the final question, however many locks came before.
            steps = p["detail"]
            padded = steps[:-1] + [{}] * (5 - len(steps[:-1])) + steps[-1:] if steps else [{}] * 6
            for d in padded[:6]:
                row += [d.get("s"), d.get("h", 0), d.get("w", 0)]
            out.writerow(row)
    print("\nSaved %d games to %s" % (len(plays), path))


def main():
    names = titles()
    ap = argparse.ArgumentParser(description="Print the Whodunnit play stats.")
    ap.add_argument("--days", type=float, help="only games started in the last N days")
    ap.add_argument("--case", choices=sorted(names), help="only this case")
    ap.add_argument("--show", type=int, default=20, help="how many recent games to list (default 20)")
    ap.add_argument("--csv", metavar="FILE", help="also save every matching game to a CSV file")
    ap.add_argument("--local", action="store_true", help="read test games from scripts/whodunnit_local.py")
    args = ap.parse_args()

    plays = load(args.local)
    if args.days:
        plays = [p for p in plays if p["startedAt"] > (time.time() - args.days * 86400) * 1000]
    if args.case:
        plays = [p for p in plays if p["game"] == args.case]
    if not plays:
        print("No games recorded yet." if not (args.days or args.case) else "No games match.")
        return
    report(plays, names, args.show)
    if args.csv:
        save(plays, names, args.csv)


if __name__ == "__main__":
    main()
