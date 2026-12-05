"""Serve the static site locally with GitHub Pages-style extensionless HTML routes."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse


class PortfolioHandler(SimpleHTTPRequestHandler):
    def translate_path(self, request_path):
        path = Path(super().translate_path(request_path))
        html = path.with_suffix(".html")
        return str(html if not path.suffix and not path.exists() and html.is_file() else path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4173)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    handler = partial(PortfolioHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"Portfolio preview at http://127.0.0.1:{args.port}/?mii=local", flush=True)
        server.serve_forever()
