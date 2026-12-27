"""The shared Whodunnit logbook. Public on purpose: everyone who plays can see who else has.

GET  /api/logbook   every signed entry, newest first
POST /api/logbook   {"action": "add", ...entry} or {"action": "delete", "id", "browser"}

Only the browser that added an entry can delete it; its id is stored but never sent out.
To remove anyone's entry, delete its field from the whodunnit:logbook hash in Upstash.
"""
import hmac
import json
import os
import re
import urllib.request
from http.server import BaseHTTPRequestHandler
from urllib.parse import urlparse

KEY = "whodunnit:logbook"
MAX_BODY = 4096
MAX_ENTRIES = 2000  # a ceiling on what a mischief-maker can fill the database with
RANKS = ("Cold case", "Constable", "Master detective", "Chief inspector", "Detective sergeant")


class NotConfigured(Exception):
    pass


def redis(*command):
    url = os.environ.get("KV_REST_API_URL") or os.environ.get("UPSTASH_REDIS_REST_URL")
    token = os.environ.get("KV_REST_API_TOKEN") or os.environ.get("UPSTASH_REDIS_REST_TOKEN")
    if not url or not token:
        raise NotConfigured()
    req = urllib.request.Request(
        url,
        data=json.dumps(command).encode(),
        headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=8) as res:
        return json.load(res)["result"]


def number(value, top):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError("expected a number")
    return int(max(0, min(value, top)))


def match(value, pattern):
    if not isinstance(value, str) or not re.fullmatch(pattern, value):
        raise ValueError("unexpected value")
    return value


def words(value, top):
    """A name as one line of plain text."""
    if not isinstance(value, str):
        raise ValueError("expected text")
    return " ".join("".join(c if c.isprintable() else " " for c in value).split())[:top]


def clean(e):
    """Keep only known fields, each forced into range. Anything else is dropped."""
    detail = e.get("detail")
    if not isinstance(detail, list) or len(detail) > 10 or e.get("mode") not in ("new", "pro") or e.get("rank") not in RANKS:
        raise ValueError("bad entry")
    return {
        "id": match(e.get("id"), r"[0-9a-f]{32}"),
        "browser": match(e.get("browser"), r"[0-9a-f]{32}"),
        "game": match(e.get("game"), r"[a-z]{2,30}"),
        "date": match(e.get("date"), r"\d{4}-\d{2}-\d{2}"),
        "finishedAt": number(e.get("finishedAt"), 10**14),
        "team": words(e.get("team"), 60) or "Unnamed team",
        "players": words(e.get("players"), 300),
        "rank": e["rank"],
        "mode": e["mode"],
        "seconds": number(e.get("seconds"), 10**7),
        "hints": number(e.get("hints"), 99),
        "reveals": number(e.get("reveals"), 99),
        "locks": number(e.get("locks"), 10),
        "used": None if e.get("used") is None else number(e["used"], 30),
        "solved": bool(e.get("solved")),
        "inTime": bool(e.get("inTime")),
        "replay": bool(e.get("replay")),
        "detail": [{"s": None if d.get("s") is None else number(d["s"], 10**7), "h": number(d.get("h"), 9)} for d in detail],
    }


def entries():
    rows = [json.loads(r) for r in redis("HVALS", KEY)]
    rows.sort(key=lambda r: -r["finishedAt"])
    return [{k: v for k, v in r.items() if k != "browser"} for r in rows[:500]]


def add(entry):
    if redis("HLEN", KEY) >= MAX_ENTRIES:
        return 507
    # HSETNX: the first signature wins, so a resend changes nothing.
    redis("HSETNX", KEY, entry["id"], json.dumps(entry, separators=(",", ":")))
    return 204


def delete(entry_id, browser):
    old = redis("HGET", KEY, entry_id)
    if not old:
        return 204
    if not hmac.compare_digest(json.loads(old)["browser"], browser):
        return 403
    redis("HDEL", KEY, entry_id)
    return 204


class handler(BaseHTTPRequestHandler):
    def reply(self, status, body=None):
        data = b"" if body is None else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def database(self, work):
        """Run work, turning database trouble into a reply. Returns None if it replied."""
        try:
            return work()
        except NotConfigured:
            self.reply(503, {"error": "The logbook has no database yet."})
        except (OSError, KeyError, ValueError, TypeError) as e:
            print("logbook store error:", repr(e))
            self.reply(502, {"error": "The logbook database could not be reached."})

    def do_GET(self):
        rows = self.database(entries)
        if rows is not None:
            self.reply(200, {"entries": rows})

    def do_POST(self):
        origin = self.headers.get("Origin")
        if origin and urlparse(origin).netloc != self.headers.get("Host"):
            return self.reply(403, {"error": "Wrong site."})
        try:
            size = int(self.headers.get("Content-Length") or 0)
            if not 0 < size <= MAX_BODY:
                raise ValueError("bad size")
            body = json.loads(self.rfile.read(size))
            if body.get("action") == "add":
                entry = clean(body)
                work = lambda: add(entry)
            elif body.get("action") == "delete":
                target, browser = match(body.get("id"), r"[0-9a-f]{32}"), match(body.get("browser"), r"[0-9a-f]{32}")
                work = lambda: delete(target, browser)
            else:
                raise ValueError("no action")
        except (ValueError, AttributeError, OverflowError):
            return self.reply(400, {"error": "Not a logbook entry."})
        status = self.database(work)
        if status is not None:
            self.reply(status)
