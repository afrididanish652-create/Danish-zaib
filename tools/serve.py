#!/usr/bin/env python3
"""Preview server with a one-click Download endpoint.
GET /download  -> Stylo_HR_Assistant_SingleFile.html as attachment
"""
import http.server
import os
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUNDLE = os.path.join(ROOT, "Stylo_HR_Assistant_SingleFile.html")


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        if path in ("/download", "/Stylo_HR_Assistant_SingleFile.html?download"):
            if os.path.exists(BUNDLE):
                data = open(BUNDLE, "rb").read()
                self.send_response(200)
                self.send_header("Content-Type", "application/octet-stream")
                self.send_header(
                    "Content-Disposition",
                    'attachment; filename="Stylo_HR_Assistant_SingleFile.html"',
                )
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
        return super().do_GET()

    def do_HEAD(self):
        path = urllib.parse.urlparse(self.path).path
        if path == "/download" and os.path.exists(BUNDLE):
            self.send_response(200)
            self.send_header("Content-Type", "application/octet-stream")
            self.send_header("Content-Disposition", 'attachment; filename="Stylo_HR_Assistant_SingleFile.html"')
            self.send_header("Content-Length", str(os.path.getsize(BUNDLE)))
            self.end_headers()
            return
        return super().do_HEAD()

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    http.server.ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
