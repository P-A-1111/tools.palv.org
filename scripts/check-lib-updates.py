#!/usr/bin/env python3
"""Report vendored libs with a newer upstream release.

Pinned versions live in libs.json and in versioned asset paths
(static.palv.org/tools/<assetV>/...). This only reports; updating a
lib means: bump libs.json, rebuild the Pagefind index if needed,
run the test suite, upload assets under a new assetV, deploy, and
verify in production. Nothing here touches production.
"""
import json, os, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
libs = json.load(open(os.path.join(ROOT, "libs.json")))
outdated = []
for name, info in libs.items():
    if info.get("frozen"):
        print(f"{name}: pinned {info['version']} (frozen by design)")
        continue
    url = f"https://api.github.com/repos/{info['repo']}/releases/latest"
    req = urllib.request.Request(url, headers={"User-Agent": "tools-palv-lib-check"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            latest = json.load(r)["tag_name"].lstrip("v")
    except Exception as e:
        print(f"{name}: pinned {info['version']}, check failed ({e})")
        continue
    state = "OUTDATED" if latest != info["version"] else "current"
    if state == "OUTDATED":
        outdated.append(name)
    print(f"{name}: pinned {info['version']}, latest {latest} ({state})")
print("outdated=true" if outdated else "outdated=false")
if os.environ.get("GITHUB_OUTPUT"):
    with open(os.environ["GITHUB_OUTPUT"], "a") as f:
        f.write("outdated=" + ("true" if outdated else "false") + "\n")
