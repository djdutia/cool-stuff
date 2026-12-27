"""The table for The Night Train: who has joined, and which clues each phone may see.

The clues live here and nowhere else, so a phone only ever receives its own, and only
for the locks the big screen has reached. Seats are handed out by the server, so two
people can never hold the same one.

POST /api/table   {"action": ...}
  big screen (knows the table's secret "host"):
    new   {host}                              -> {code}
    host  {code, host, stage, paused, over}   -> {started, players}
    start {code, host}                        -> {started, players}
    drop  {code, host, seat}                  -> {started, players}   seat waits for another phone
    leave {code, host, seat}                  -> {started, players}   clues go to whoever is left
  a player's phone (knows its own secret "browser"):
    join  {code, browser, name}               -> what this phone may see
    look  {code, browser}                     -> the same, again

Storage is one Redis hash per table, which deletes itself after a day.
"""
import base64
import hmac
import json
import os
import re
import secrets
import urllib.request
from http.server import BaseHTTPRequestHandler
from urllib.parse import urlparse

PREFIX = "whodunnit:table:"
DAY = 24 * 60 * 60
MAX_BODY = 1024
LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # nothing that looks like something else
SEATS = ("p1", "p2", "p3", "p4", "p5")
# How the five notebooks are shared out, by number of players.
SHARES = {2: [[1, 3, 5], [2, 4]], 3: [[1, 4], [2, 5], [3]], 4: [[1], [2], [3], [4, 5]], 5: [[1], [2], [3], [4], [5]]}
STAGES = 4  # three locks and the final question
# Base64 so nobody reading the source is spoiled by accident.
NOTEBOOKS = json.loads(base64.b64decode("eyJ3aG8iOlsiVGhlIGNvbmR1Y3RvciIsIlRoZSBkaW5pbmcgY2FyIHdhaXRlciIsIlRoZSBzdHVkZW50IiwiVGhlIHJldGlyZWQgY3VzdG9tcyBtYW4iLCJUaGUgYm95IGluIHRoZSB0b3AgYnVuayJdLCJub3RlcyI6eyIxIjpbIk1yIENvc3RhIHRvb2sgYSBjb21wYXJ0bWVudCBuZXh0IGRvb3IgdG8gU2lnbm9yYSBCcnVuby4gVGhleSBoYWQgb25lIGFyZ3VtZW50IHRocm91Z2ggdGhlIHdhbGwgYmVmb3JlIHdlIGxlZnQgVmllbm5hLiIsIk15IHN0b3BzIHRvbmlnaHQ6IEtsYWdlbmZ1cnQgMDA6NDAgdG8gMDA6NTAuIFZpbGxhY2ggMDE6MjAgdG8gMDE6MzUuIEFybm9sZHN0ZWluIDAyOjAwIHRvIDAyOjA4LiBUYXJ2aXNpbyAwMjoyMCB0byAwMjo0NS4gVWRpbmUgMDQ6MDAgdG8gMDQ6MTAuPGJyPjxicj5NaXNzIEZhcmthcyBzY3JlYW1lZCB0aGF0IHRoZSB2aW9saW4gd2FzIGdvbmUgYXQgdHdlbnR5IHBhc3QgdGhyZWUuIiwiVW5kZXIgdGhlIGRvb3Igb2YgPGI+RHIgQWRsZXI8L2I+J3MgY29tcGFydG1lbnQgSSBmb3VuZCBhIHRvcm4gc3RyaXAgb2YgYSBub3RlLiBJdCByZWFkcywgdG9wIHRvIGJvdHRvbTo8ZGl2IGNsYXNzPVwiZG9jIG1vbm8gYmlnIGNlbnRlclwiPlM8YnI+SDxicj5FPGJyPks8L2Rpdj4iLCJTaWdub3JhIEJydW5vIHdhcyBhdCBteSBkZXNrIGRpc3B1dGluZyBoZXIgZmFyZSBmb3IgdGhlIHdob2xlIG9mIHRoZSBBcm5vbGRzdGVpbiBzdG9wLiJdLCIyIjpbIkRyIEFkbGVyIGlzIG5vdCBpbiBjb21wYXJ0bWVudCAxLiBIZSB3YXMgb2ZmZXJlZCBpdCwgc2F3IHRoZSBicm9rZW4gYmxpbmQsIGFuZCBzZW50IGl0IGJhY2suIiwiSSBwYXNzZWQgY29tcGFydG1lbnQgNiB3aXRoIGEgdHJheSBhdCBhIHF1YXJ0ZXIgcGFzdCBvbmUuIE1pc3MgRmFya2FzIHdhcyBwbGF5aW5nIGEgZmV3IHNvZnQgbm90ZXMuIFRoZSB2aW9saW4gd2FzIHNhZmUgdGhlbi4iLCJVbmRlciB0aGUgZG9vciBvZiA8Yj5NYWRhbWUgRHV2YWw8L2I+J3MgY29tcGFydG1lbnQgSSBmb3VuZCBhIHRvcm4gc3RyaXAgb2YgYSBub3RlLiBJdCByZWFkcywgdG9wIHRvIGJvdHRvbTo8ZGl2IGNsYXNzPVwiZG9jIG1vbm8gYmlnIGNlbnRlclwiPkQ8YnI+TDxicj5MPGJyPlI8L2Rpdj4iLCJNciBDb3N0YSdzIHJpZ2h0IGFybSBpcyBpbiBwbGFzdGVyIGZyb20gdGhlIHNob3VsZGVyIGRvd24uIEkgaGFkIHRvIGN1dCB1cCBoaXMgZGlubmVyIGZvciBoaW0uIl0sIjMiOlsiSGVyciBFZ2dlciBpcyBpbiB0aGUgY29tcGFydG1lbnQgZXhhY3RseSBiZXR3ZWVuIERyIEFkbGVyJ3MgYW5kIE1hZGFtZSBEdXZhbCdzLiIsIkkgd2FzIGhhbGYgYXdha2Ugd2hlbiBJIGhlYXJkIHRoZSB0d28gbGF0Y2hlcyBvZiBhIHZpb2xpbiBjYXNlIHNuYXAgb3Blbi4gSSBoZWFyZCB0aGVtIGNsZWFybHkgYmVjYXVzZSB0aGUgd2hlZWxzIHdlcmUgc2lsZW50LiBXZSB3ZXJlIHN0YW5kaW5nIHNvbWV3aGVyZS4iLCJVbmRlciB0aGUgZG9vciBvZiA8Yj5TaWdub3JhIEJydW5vPC9iPidzIGNvbXBhcnRtZW50IEkgZm91bmQgYSB0b3JuIHN0cmlwIG9mIGEgbm90ZS4gSXQgcmVhZHMsIHRvcCB0byBib3R0b206PGRpdiBjbGFzcz1cImRvYyBtb25vIGJpZyBjZW50ZXJcIj5JPGJyPkU8YnI+STxicj5PPC9kaXY+IiwiVGhlIGxpbmVuIGxvY2tlciBpcyBhYm92ZSB0aGUgY2FycmlhZ2UgZG9vci4gSXRzIGZsYXAgZHJvcHMgc2h1dCwgc28geW91IGhvbGQgaXQgdXAgd2l0aCBvbmUgaGFuZCBhbmQgbG9hZCBpdCB3aXRoIHRoZSBvdGhlci4iXSwiNCI6WyJTaWdub3JhIEJydW5vJ3MgY29tcGFydG1lbnQgaGFzIGEgbG93ZXIgbnVtYmVyIHRoYW4gTXIgQ29zdGEncy4gSSBoYXZlIHRoZW0gZG93biBpbiB0aGF0IG9yZGVyLiIsIkZyb20gdGhlIG1vbWVudCB3ZSBzdG9wcGVkIGF0IFRhcnZpc2lvIHVudGlsIHdlIHB1bGxlZCBvdXQgSSBzdG9vZCBzbW9raW5nIGluIHRoZSBjb3JyaWRvci4gTm8gY29tcGFydG1lbnQgZG9vciBvcGVuZWQuIiwiVW5kZXIgdGhlIGRvb3Igb2YgPGI+TXIgQ29zdGE8L2I+J3MgY29tcGFydG1lbnQgSSBmb3VuZCBhIHRvcm4gc3RyaXAgb2YgYSBub3RlLiBJdCByZWFkcywgdG9wIHRvIGJvdHRvbTo8ZGl2IGNsYXNzPVwiZG9jIG1vbm8gYmlnIGNlbnRlclwiPk48YnI+VDxicj5OPGJyPkM8L2Rpdj4iLCJBdCBBcm5vbGRzdGVpbiwgTWFkYW1lIER1dmFsIGdvdCBkb3duIHRvIHRoZSBwbGF0Zm9ybSB0byBwb3N0IGEgbGV0dGVyLiBJIHdhdGNoZWQgaGVyIGZyb20gdGhlIHdpbmRvdyB1bnRpbCBzaGUgY2xpbWJlZCBiYWNrIGFzIHdlIG1vdmVkLiJdLCI1IjpbIk1hZGFtZSBEdXZhbCdzIGNvbXBhcnRtZW50IGhhcyBhIGhpZ2hlciBudW1iZXIgdGhhbiBEciBBZGxlcidzLiBJIGNhcnJpZWQgaGVyIGJhZ3MgcGFzdCBoaXMgZG9vci4iLCJBdCBWaWxsYWNoIHRoZSBoZWF0aW5nIGJyb2tlIGFuZCBldmVyeWJvZHkgY2FtZSBvdXQgaW50byB0aGUgY29ycmlkb3IgaW4gdGhlaXIgcHlqYW1hcyB0byBjb21wbGFpbi4gWW91IGNvdWxkbid0IGhhdmUgbW92ZWQgYSBtYXRjaGJveCB3aXRob3V0IGJlaW5nIHNlZW4uIiwiVW5kZXIgdGhlIGRvb3Igb2YgPGI+SGVyciBFZ2dlcjwvYj4ncyBjb21wYXJ0bWVudCBJIGZvdW5kIGEgdG9ybiBzdHJpcCBvZiBhIG5vdGUuIEl0IHJlYWRzLCB0b3AgdG8gYm90dG9tOjxkaXYgY2xhc3M9XCJkb2MgbW9ubyBiaWcgY2VudGVyXCI+STxicj5FPGJyPk48YnI+RTwvZGl2PiIsIkhlcnIgRWdnZXIgc25vcmVzIHJpZ2h0IHRocm91Z2ggdGhlIHdhbGwgYnkgbXkgYnVuay4gSGUgZGlkIG5vdCBzdG9wIG9uY2Ugd2hpbGUgd2Ugc3Rvb2QgYXQgQXJub2xkc3RlaW4uIl19fQ=="))


class NotConfigured(Exception):
    pass


class Refuse(Exception):
    """Something to tell the player. args: HTTP status, reason."""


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


def match(value, pattern):
    if not isinstance(value, str) or not re.fullmatch(pattern, value):
        raise ValueError("unexpected value")
    return value


def secret(value):
    return match(value, r"[0-9a-f]{32}")


def read(code):
    flat = redis("HGETALL", PREFIX + code)
    table = dict(zip(flat[::2], flat[1::2]))
    if "host" not in table:
        raise Refuse(404, "unknown")
    table["seated"] = {s: json.loads(table[s]) for s in SEATS if s in table}
    table["shares"] = json.loads(table["shares"]) if "shares" in table else None
    return table


def for_host(table):
    shares = table["shares"]
    seats = shares or table["seated"]
    return {
        "started": shares is not None,
        "players": [
            {
                "seat": s,
                "name": table["seated"][s]["name"] if s in table["seated"] else None,
                "holds": [NOTEBOOKS["who"][n - 1] for n in shares[s]] if shares else [],
            }
            for s in SEATS
            if s in seats
        ],
    }


def for_player(table, browser):
    seat = next((s for s, p in table["seated"].items() if hmac.compare_digest(p["browser"], browser)), None)
    if seat is None:
        return None
    shares, over, paused = table["shares"], table.get("over") == "1", table.get("paused") == "1"
    view = {"name": table["seated"][seat]["name"], "started": shares is not None, "over": over, "paused": paused, "notebooks": []}
    if shares and not over and not paused:
        stage = int(table.get("stage", 1))
        view["notebooks"] = [{"who": NOTEBOOKS["who"][n - 1], "notes": NOTEBOOKS["notes"][str(n)][:stage]} for n in shares[seat]]
    return view


def new(body):
    host = secret(body.get("host"))
    for _ in range(6):
        code = "".join(secrets.choice(LETTERS) for _ in range(4))
        if redis("HSETNX", PREFIX + code, "host", host):
            redis("EXPIRE", PREFIX + code, DAY)
            return {"code": code}
    raise Refuse(503, "busy")


def host_action(action, body):
    code, host = match(body.get("code"), r"[A-Z0-9]{4}"), secret(body.get("host"))
    key, table = PREFIX + code, read(code)
    if not hmac.compare_digest(table["host"], host):
        raise Refuse(403, "not yours")
    if action == "start" and table["shares"] is None:
        seated = list(table["seated"])
        if len(seated) < 2:
            raise Refuse(409, "too few")
        redis("HSETNX", key, "shares", json.dumps(dict(zip(seated, SHARES[len(seated)]))))
    elif action == "drop":
        redis("HDEL", key, match(body.get("seat"), r"p[1-5]"))
    elif action == "leave":
        seat, shares = match(body.get("seat"), r"p[1-5]"), table["shares"]
        if shares is None:
            raise Refuse(409, "not started")
        if seat in shares:  # asking twice changes nothing
            staying = [s for s in shares if s != seat and s in table["seated"]]
            if not staying:
                raise Refuse(409, "nobody left")
            for notebook in shares.pop(seat):
                shares[min(staying, key=lambda s: len(shares[s]))].append(notebook)
            redis("HSET", key, "shares", json.dumps(shares))
            redis("HDEL", key, seat)
    elif action == "host":
        stage = body.get("stage")
        if isinstance(stage, bool) or not isinstance(stage, int) or not 1 <= stage <= STAGES:
            raise ValueError("bad stage")
        want = {"stage": str(stage), "paused": "1" if body.get("paused") else "0", "over": "1" if body.get("over") else "0"}
        change = [x for k, v in want.items() if table.get(k) != v for x in (k, v)]
        if change:
            redis("HSET", key, *change)
        return for_host(table)
    return for_host(read(code))


def player_action(action, body):
    code, browser = match(body.get("code"), r"[A-Z0-9]{4}"), secret(body.get("browser"))
    key, table = PREFIX + code, read(code)
    view = for_player(table, browser)
    if view or action == "look":
        return view or {"gone": True}
    if not isinstance(body.get("name"), str):
        raise ValueError("expected a name")
    name = " ".join("".join(c if c.isprintable() else " " for c in body["name"]).split())[:20]
    if not name:
        raise ValueError("empty name")
    if table.get("over") == "1":
        raise Refuse(409, "over")
    me = json.dumps({"browser": browser, "name": name})
    for seat in table["shares"] or SEATS:
        if redis("HSETNX", key, seat, me):
            table = read(code)
            if table["shares"] is not None and seat not in table["shares"]:
                redis("HDEL", key, seat)  # the game started in the same instant, without this seat
                break
            return for_player(table, browser)
    raise Refuse(409, "started" if table["shares"] is not None else "full")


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
            return self.reply(403, {"error": "wrong site"})
        try:
            size = int(self.headers.get("Content-Length") or 0)
            if not 0 < size <= MAX_BODY:
                raise ValueError("bad size")
            body = json.loads(self.rfile.read(size))
            action = body.get("action")
        except (ValueError, AttributeError):
            return self.reply(400, {"error": "bad request"})
        try:
            if action == "new":
                result = new(body)
            elif action in ("host", "start", "drop", "leave"):
                result = host_action(action, body)
            elif action in ("join", "look"):
                result = player_action(action, body)
            else:
                return self.reply(400, {"error": "bad request"})
        except Refuse as e:
            return self.reply(e.args[0], {"error": e.args[1]})
        except NotConfigured:
            return self.reply(503, {"error": "no database"})
        except ValueError:
            return self.reply(400, {"error": "bad request"})
        except (OSError, KeyError, TypeError) as e:
            print("table store error:", repr(e))
            return self.reply(502, {"error": "database"})
        self.reply(200, result)
