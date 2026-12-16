#!/usr/bin/env python3
"""Run the Pakka Investor course on this computer, with save and resume working.

  python3 scripts/investor_local.py          then open http://localhost:8799
  python3 scripts/investor_local.py --wifi   for phones on the same Wi-Fi; prints the address

Only the course's own files are served, so nothing private in this folder can be opened.
Uses the real api/investor.py with a stand-in database in one temporary file, which both
commands above share. Nothing reaches the live site.
"""
import importlib.util
import json
import socket
import sys
import tempfile
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SAVES = Path(tempfile.gettempdir()) / "pakka-test-saves.json"
lock = threading.Lock()


def fake_redis(command, key, *rest):
    with lock:
        db = json.loads(SAVES.read_text()) if SAVES.exists() else {}
        db = {k: v for k, v in db.items() if v[1] > time.time()}
        value, ends = db.get(key, [None, time.time() + 1e9])
        result = value
        if command == "SET":
            db[key] = [rest[0], time.time() + rest[2]]
        elif command == "INCR":
            result = (value or 0) + 1
            db[key] = [result, ends]
        elif command == "EXPIRE":
            db[key] = [value, time.time() + rest[0]]
        elif command == "DEL":
            db.pop(key, None)
        if command != "GET":
            SAVES.write_text(json.dumps(db))
        return result


sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("investor_api", ROOT / "api/investor.py")
api = importlib.util.module_from_spec(spec)
spec.loader.exec_module(api)
api.redis = fake_redis


class Site(api.handler, SimpleHTTPRequestHandler):
    def __init__(self, *args):
        SimpleHTTPRequestHandler.__init__(self, *args, directory=str(ROOT))

    def send_head(self):
        path = self.path.split("?")[0]
        if path in ("/", "/invest", "/invest.html"):
            self.path = "/invest.html"
        elif ".." in path or "%" in path or not path.endswith((".js", ".css")) or not path.startswith(
            ("/css/investor.css", "/js/investor/", "/data/investor/")
        ):
            return self.send_error(404)
        return SimpleHTTPRequestHandler.send_head(self)

    def do_POST(self):
        if self.path != "/api/investor":
            return self.send_error(404)
        api.handler.do_POST(self)

    def end_headers(self):
        if self.command != "POST":
            self.send_header("Cache-Control", "no-store")
        SimpleHTTPRequestHandler.end_headers(self)

    def log_message(self, fmt, *args):
        if self.command == "POST":
            print("save:", fmt % args, flush=True)


if __name__ == "__main__":
    address = ("127.0.0.1", 8799)
    if "--wifi" in sys.argv:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("192.0.2.1", 9))  # sends nothing; only finds this computer's own address
            address = (s.getsockname()[0], 8800)
    print("Open http://%s:%d  (Ctrl+C to stop)" % (address[0].replace("127.0.0.1", "localhost"), address[1]), flush=True)
    try:
        ThreadingHTTPServer(address, Site).serve_forever()
    except KeyboardInterrupt:
        pass
