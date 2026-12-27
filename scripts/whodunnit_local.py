#!/usr/bin/env python3
"""Run the whole site on this computer, with the Whodunnit play log working.

  python3 scripts/whodunnit_local.py           then open http://localhost:8791/whodunnit
  python3 scripts/whodunnit_stats.py --local   in another terminal, to see the stats

Uses the real functions in api/ with a stand-in database that lives in memory:
nothing reaches the live site, and stopping this script wipes the test games.
"""
import importlib.util
import json
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT, DB_PORT = 8791, 8792
TOKEN = "local"
hashes = {}


class FakeRedis(BaseHTTPRequestHandler):
    def do_POST(self):
        command = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        name, table = command[0], hashes.setdefault(command[1], {})
        if name == "HGET":
            result = table.get(command[2])
        elif name == "HSET" or (name == "HSETNX" and command[2] not in table):
            table.update(zip(command[2::2], command[3::2]))
            result = 1
        elif name == "HSETNX":
            result = 0
        elif name == "HDEL":
            result = 1 if table.pop(command[2], None) else 0
        elif name == "HGETALL":
            result = [x for pair in table.items() for x in pair]
        elif name == "EXPIRE":  # test tables just last until this script stops
            result = 1
        elif name == "HLEN":
            result = len(table)
        else:  # HVALS
            result = list(table.values())
        data = json.dumps({"result": result}).encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


os.environ.update(KV_REST_API_URL="http://127.0.0.1:%d" % DB_PORT, KV_REST_API_TOKEN=TOKEN)
sys.dont_write_bytecode = True


def function(name):
    spec = importlib.util.spec_from_file_location(name + "_api", ROOT / "api" / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


api, logbook, table = function("whodunnit"), function("logbook"), function("table")


class Site(api.handler, SimpleHTTPRequestHandler):
    """Static files like Vercel serves them, plus the API functions."""

    def __init__(self, *args):
        SimpleHTTPRequestHandler.__init__(self, *args, directory=str(ROOT))

    reply = api.handler.reply
    database = logbook.handler.database

    def do_POST(self):
        if self.path == "/api/logbook":
            return logbook.handler.do_POST(self)
        if self.path == "/api/table":
            return table.handler.do_POST(self)
        api.handler.do_POST(self)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/logbook":
            return logbook.handler.do_GET(self)
        # Same as on Vercel: no dotfiles, API source or scripts.
        if path.startswith(("/api", "/scripts", "/.")):
            return self.send_error(404)
        if path != "/" and "." not in path:
            self.path = path + ".html"
        SimpleHTTPRequestHandler.do_GET(self)

    def end_headers(self):
        if self.command != "POST":
            self.send_header("Cache-Control", "no-store")
        SimpleHTTPRequestHandler.end_headers(self)

    def log_message(self, fmt, *args):
        if self.command == "POST" and self.path != "/api/table":  # phones ask every few seconds
            print("play log:", fmt % args, flush=True)


if __name__ == "__main__":
    db = ThreadingHTTPServer(("127.0.0.1", DB_PORT), FakeRedis)
    threading.Thread(target=db.serve_forever, daemon=True).start()
    print("Open http://localhost:%d/whodunnit  (Ctrl+C to stop)" % PORT, flush=True)
    try:
        ThreadingHTTPServer(("127.0.0.1", PORT), Site).serve_forever()
    except KeyboardInterrupt:
        pass
