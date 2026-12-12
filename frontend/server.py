"""Lightweight static + SPA fallback server for ClimaNest frontend/dist."""

import http.server
import os
import socketserver
import urllib.parse
from pathlib import Path

PORT = 5500
DIST_DIR = Path(__file__).resolve().parent / "dist"


class SpaRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST_DIR), **kwargs)

    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)
        clean_path = urllib.parse.unquote(parsed.path).lstrip("/")
        candidate = (DIST_DIR / clean_path).resolve()

        # Prevent path traversal outside DIST_DIR
        try:
            candidate.relative_to(DIST_DIR.resolve())
        except ValueError:
            self.send_error(403, "Forbidden")
            return

        if clean_path and candidate.is_file():
            return super().do_GET()

        if clean_path and (candidate / "index.html").is_file():
            self.path = f"/{clean_path.rstrip('/')}/index.html"
            return super().do_GET()

        # Fallback to React SPA index.html for client-side routes (/dashboard, /safety-boost, etc.)
        self.path = "/index.html"
        return super().do_GET()


if __name__ == "__main__":
    if not DIST_DIR.is_dir():
        raise SystemExit(f"Missing build directory: {DIST_DIR}. Run 'npm run build' in frontend/ first.")

    os.chdir(DIST_DIR)
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("127.0.0.1", PORT), SpaRequestHandler) as httpd:
        print(f"ClimaNest Frontend serving {DIST_DIR} at http://localhost:{PORT}")
        httpd.serve_forever()
