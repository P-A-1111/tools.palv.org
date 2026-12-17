#!/usr/bin/env python3
"""Build the Pagefind search index from the published pages.

Snapshots every page the Go server renders (tools, categories,
downloaders) into a temp static site, then runs
the Pagefind CLI over it. Output lands in static/pagefind/ and is
served like any other asset (R2 via ASSET_BASE in production).

Usage: PAGEFIND_BIN=/path/to/pagefind python3 scripts/build-pagefind.py
Requires the server binary built as ./tools-palv or TOOLS_BIN set.
"""
import json, os, shutil, subprocess, sys, tempfile, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 9471
BASE = f"http://127.0.0.1:{PORT}"


def fetch(path):
    req = urllib.request.Request(BASE + path, headers={"User-Agent": "tools-palv-indexer"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()


def main():
    pagefind = os.environ.get("PAGEFIND_BIN", "pagefind")
    binary = os.environ.get("TOOLS_BIN", os.path.join(ROOT, "tools-palv"))
    tools = json.load(open(os.path.join(ROOT, "data/tools.json")))
    cats = sorted({t["category"] for t in tools})
    def slug(c):
        import re
        return re.sub(r"[^a-z0-9]+", "-", c.lower()).strip("-")
    # Institutional pages live on palv.org (301 from here); indexing
    # them would pull palv.org content into the tools search.
    paths = ["/", "/categories"]
    paths += ["/category/" + slug(c) for c in cats]
    paths += ["/" + t["slug"] for t in tools]

    env = dict(os.environ, PORT=str(PORT))
    server = subprocess.Popen([binary], env=env,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                fetch("/healthz"); break
            except Exception:
                time.sleep(0.2)
        site = tempfile.mkdtemp(prefix="tools-palv-site-")
        for path in paths:
            html = fetch(path)
            dest = os.path.join(site, path.strip("/"), "index.html") \
                if path != "/" else os.path.join(site, "index.html")
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            open(dest, "wb").write(html)
        out = os.path.join(ROOT, "static/pagefind")
        shutil.rmtree(out, ignore_errors=True)
        subprocess.run([pagefind, "--site", site, "--output-path", out,
                        "--force-language", "en"], check=True)
        # Drop the prebuilt UIs; the hub uses the JS API with its own
        # classic list rendering.
        for name in os.listdir(out):
            if name.startswith(("pagefind-ui", "pagefind-modular-ui",
                                "pagefind-component-ui", "pagefind-highlight")):
                os.remove(os.path.join(out, name))
        total = sum(os.path.getsize(os.path.join(d, f))
                    for d, _, fs in os.walk(out) for f in fs)
        print(f"pagefind: {len(paths)} pages indexed, bundle {total} bytes")
    finally:
        server.terminate()


if __name__ == "__main__":
    main()
