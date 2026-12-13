#!/usr/bin/env python3
"""Run the whole site on this computer, with the Whodunnit play log working.

  python3 scripts/whodunnit_local.py           then open http://localhost:8791/whodunnit
  python3 scripts/whodunnit_stats.py --local   in another terminal, to see the stats

Uses the real api/whodunnit.py with a stand-in database that lives in memory:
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
games = {}


class FakeRedis(BaseHTTPRequestHandler):
    def do_POST(self):
        command = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if command[0] == "HGET":
            result = games.get(command[2])
        elif command[0] == "HSET":
            games[command[2]] = command[3]
            result = 1
        else:  # HVALS
            result = list(games.values())
        data = json.dumps({"result": result}).encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


os.environ.update(KV_REST_API_URL="http://127.0.0.1:%d" % DB_PORT, KV_REST_API_TOKEN=TOKEN)
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("whodunnit_api", ROOT / "api/whodunnit.py")
api = importlib.util.module_from_spec(spec)
spec.loader.exec_module(api)


class Site(api.handler, SimpleHTTPRequestHandler):
    """Static files like Vercel serves them, plus the API's do_POST."""

    def __init__(self, *args):
        SimpleHTTPRequestHandler.__init__(self, *args, directory=str(ROOT))

    def do_GET(self):
        path = self.path.split("?")[0]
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
        if self.command == "POST":
            print("play log:", fmt % args, flush=True)


if __name__ == "__main__":
    db = ThreadingHTTPServer(("127.0.0.1", DB_PORT), FakeRedis)
    threading.Thread(target=db.serve_forever, daemon=True).start()
    print("Open http://localhost:%d/whodunnit  (Ctrl+C to stop)" % PORT, flush=True)
    try:
        ThreadingHTTPServer(("127.0.0.1", PORT), Site).serve_forever()
    except KeyboardInterrupt:
        pass
