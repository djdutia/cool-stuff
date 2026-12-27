"""Play log for the Whodunnit page.

POST /api/whodunnit: the game sends an anonymous snapshot of the current play.
Write-only on purpose. To read the log, run scripts/whodunnit_stats.py locally.

Storage is one Redis hash: play id -> JSON record. The Upstash for Redis integration
adds the environment variables it needs, KV_REST_API_URL and KV_REST_API_TOKEN.
"""
import json
import os
import re
import time
import urllib.request
from http.server import BaseHTTPRequestHandler
from urllib.parse import urlparse

KEY = "whodunnit:plays"
MAX_BODY = 4096
DAY_MS = 24 * 60 * 60 * 1000
STATUSES = ("playing", "solved", "failed", "quit", "switched")
KINDS = ("locks", "split", "leads", "ask")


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


def clean(p):
    """Keep only known fields, each forced into range. Anything else is dropped."""
    if not isinstance(p, dict) or p.get("status") not in STATUSES or p.get("mode") not in ("new", "pro"):
        raise ValueError("bad play")
    detail = p.get("detail")
    if not isinstance(detail, list) or len(detail) > 10:
        raise ValueError("bad detail")
    # Games cached from before there were kinds send neither of these.
    kind, path = p.get("kind", "locks"), p.get("path", [])
    if kind not in KINDS or not isinstance(path, list) or len(path) > 30:
        raise ValueError("bad kind or path")
    return {
        "kind": kind,
        "path": [match(x, r"[a-z0-9]{1,12}") for x in path],
        "id": match(p.get("id"), r"[0-9a-f]{32}"),
        "browser": match(p.get("browser"), r"[0-9a-f]{32}"),
        "seq": number(p.get("seq"), 10**6),
        "game": match(p.get("game"), r"[a-z]{2,30}"),
        "mode": p["mode"],
        "status": p["status"],
        "played": number(p.get("played"), 10**7),
        "penalty": number(p.get("penalty"), 10**5),
        "hints": number(p.get("hints"), 99),
        "reveals": number(p.get("reveals"), 99),
        "wrong": number(p.get("wrong"), 9999),
        "solved": number(p.get("solved"), 10),
        "detail": [
            {
                "s": None if d.get("s") is None else number(d["s"], 10**7),
                "h": number(d.get("h"), 9),
                "w": number(d.get("w"), 9999),
                "r": bool(d.get("r")),
            }
            for d in detail
        ],
    }


def record(p, now):
    play = clean(p)
    old = redis("HGET", KEY, play["id"])
    old = json.loads(old) if old else None
    # A finished play is final, and a slow request must not undo a newer one.
    if old and (old["endedAt"] or old["seq"] >= play["seq"]):
        return
    play["startedAt"] = old["startedAt"] if old else now - number(p.get("sinceStart"), 30 * DAY_MS)
    ended = play["status"] != "playing"
    play["endedAt"] = max(play["startedAt"], now - number(p.get("sinceEnd"), 30 * DAY_MS)) if ended else None
    play["lastSeen"] = play["endedAt"] or now
    redis("HSET", KEY, play["id"], json.dumps(play, separators=(",", ":")))


class handler(BaseHTTPRequestHandler):
    def reply(self, status, body=None):
        data = b"" if body is None else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        origin = self.headers.get("Origin")
        if origin and urlparse(origin).netloc != self.headers.get("Host"):
            return self.reply(403, {"error": "Wrong site."})
        try:
            size = int(self.headers.get("Content-Length") or 0)
            if not 0 < size <= MAX_BODY:
                raise ValueError("bad size")
            play = json.loads(self.rfile.read(size))
            clean(play)
            number(play.get("sinceStart"), 0)
            number(play.get("sinceEnd"), 0)
        except (ValueError, AttributeError, OverflowError):
            return self.reply(400, {"error": "Not a play."})
        try:
            record(play, int(time.time() * 1000))
        except NotConfigured:
            return self.reply(503, {"error": "The play log has no database yet."})
        except (OSError, KeyError, ValueError) as e:
            print("whodunnit store error:", repr(e))
            return self.reply(502, {"error": "The play log database could not be reached."})
        self.reply(204)
