"""Save and resume for the Pakka Investor course.

POST /api/investor with {"do": ...}:
  open    name, mail         find saved progress; never creates any
  start   name, mail, data   create it (or add to it)
  save    key, data          add newer progress; answers with the combined result
  delete  key                remove it

A name and email are NOT a password: anyone who knows both can open that progress. So only
lesson ticks, stars and scores are kept here, never the learner's money plan. The name and
email are turned into a code (the key) and are not stored.

Storage is one Redis string per learner, dropped after two years without a visit. It uses the
same Upstash database as the Whodunnit play log.
"""
import hashlib
import json
import os
import re
import time
import unicodedata
import urllib.request
from http.server import BaseHTTPRequestHandler
from urllib.parse import urlparse

PREFIX = "investor:save:"
MAX_BODY = 60000
KEEP_SECONDS = 2 * 365 * 24 * 60 * 60
TRIES, TRY_SECONDS = 60, 600  # sign-ins allowed per network, so a whole class can share one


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


def key_for(name, mail):
    """Same code for "R. K. Sharma" and "rk sharma": capitals, spaces and dots are ignored."""
    if not isinstance(name, str) or not isinstance(mail, str) or len(name) > 80 or len(mail) > 254:
        raise ValueError("bad name or mail")
    name = "".join(c for c in unicodedata.normalize("NFKC", name).casefold() if unicodedata.category(c)[0] in "LMN")
    mail = unicodedata.normalize("NFKC", mail).strip().casefold()
    if not name or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", mail):
        raise ValueError("bad name or mail")
    return hashlib.pbkdf2_hmac("sha256", (name + "\n" + mail).encode(), b"pakka-investor", 300000).hex()


def good_key(key):
    if not isinstance(key, str) or not re.fullmatch(r"[0-9a-f]{64}", key):
        raise ValueError("bad key")
    return key


def numbers(value, pattern, top, most):
    """A dict of sensible numbers. Anything else in it is dropped."""
    out = {}
    for k, v in value.items() if isinstance(value, dict) else ():
        if len(out) < most and re.fullmatch(pattern, k) and type(v) in (int, float) and 0 <= v <= top:
            out[k] = round(v)
    return out


def clean(d):
    if not isinstance(d, dict):
        raise ValueError("bad data")
    ses = {}
    for k, v in d["ses"].items() if isinstance(d.get("ses"), dict) else ():
        if len(ses) < 200 and re.fullmatch(r"\d{1,2}\.\d{1,2}", k) and isinstance(v, dict):
            ses[k] = {"done": numbers(v.get("done"), r"learn|check|end|g\d{1,2}", 100, 30)}
            ses[k].update(numbers({"stars": v.get("stars")}, "stars", 3, 1))
    last = d.get("last")
    return {
        "ses": ses,
        "best": numbers(d.get("best"), r"[\w .,?:'&+-]{1,80}", 100, 600),
        "prac": numbers(d.get("prac"), r"[\w .,?:'&+-]{1,80}", 10**6, 100),
        "last": last if isinstance(last, str) and re.fullmatch(r"\d{1,2}\.\d{1,2}", last) else None,
        "at": numbers({"at": d.get("at")}, "at", time.time() * 1000 + 6e4, 1).get("at", 0),
    }


def most(a, b):
    return {k: max(a.get(k, 0), b.get(k, 0)) for k in {**a, **b}}


def merge(a, b):
    """Two devices never undo each other: the better result of each lesson is kept."""
    out = {"best": most(a["best"], b["best"]), "prac": most(a["prac"], b["prac"]), "ses": {}}
    for k in {**a["ses"], **b["ses"]}:
        x, y = a["ses"].get(k, {"done": {}}), b["ses"].get(k, {"done": {}})
        out["ses"][k] = {"done": most(x["done"], y["done"])}
        if x.get("stars") or y.get("stars"):
            out["ses"][k]["stars"] = max(x.get("stars", 0), y.get("stars", 0))
    newer = a if a["at"] > b["at"] else b
    out["last"], out["at"] = newer["last"] or a["last"] or b["last"], newer["at"]
    return out


def load(key):
    raw = redis("GET", PREFIX + key)
    return json.loads(raw) if raw else None


def store(key, data):
    redis("SET", PREFIX + key, json.dumps(data, separators=(",", ":")), "EX", KEEP_SECONDS)


def too_many(network):
    key = "investor:tries:" + hashlib.sha256(network.encode()).hexdigest()[:32]
    count = redis("INCR", key)
    if count == 1:
        redis("EXPIRE", key, TRY_SECONDS)
    return count > TRIES


def act(p, network):
    """Returns (status, body)."""
    do = p.get("do")
    if do in ("open", "start"):
        key = key_for(p.get("name"), p.get("mail"))
        data = clean(p.get("data")) if do == "start" else None
        if too_many(network):
            return 429, {"error": "Too many tries."}
        old = load(key)
        if do == "open":
            return 200, {"found": True, "key": key, "data": old} if old else {"found": False}
        data = merge(old, data) if old else data
        store(key, data)
        return 200, {"key": key, "data": data}
    if do == "save":
        key, data = good_key(p.get("key")), clean(p.get("data"))
        old = load(key)
        if not old:
            return 404, {"error": "No such progress."}
        data = merge(old, data)
        store(key, data)
        return 200, {"data": data}
    if do == "delete":
        redis("DEL", PREFIX + good_key(p.get("key")))
        return 200, {}
    raise ValueError("bad request")


class handler(BaseHTTPRequestHandler):
    def reply(self, status, body):
        data = json.dumps(body).encode()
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
        network = (self.headers.get("X-Forwarded-For") or self.client_address[0]).split(",")[0].strip()
        try:
            size = int(self.headers.get("Content-Length") or 0)
            if not 0 < size <= MAX_BODY:
                raise ValueError("bad size")
            p = json.loads(self.rfile.read(size))
            if not isinstance(p, dict):
                raise ValueError("bad request")
        except (ValueError, OverflowError):
            return self.reply(400, {"error": "Not understood."})
        try:
            status, body = act(p, network)
        except NotConfigured:
            status, body = 503, {"error": "There is no database yet."}
        except OSError as e:
            print("investor store error:", repr(e))
            status, body = 502, {"error": "The database could not be reached."}
        except (ValueError, OverflowError):
            status, body = 400, {"error": "Not understood."}
        self.reply(status, body)
