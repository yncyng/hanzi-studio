"""Stage 1: download pinned sources and verify sha256 (SPEC §15.1.1).

A source with an empty sha256 is pinned on first download (the lock file is updated);
afterwards a mismatch fails the run. `pipeline fetch --repin NAME` re-pins one source.
"""

import hashlib
import sys
import urllib.request

from . import jsonio
from .paths import CACHE, CONTENT, LOCK


def cache_path(name: str):
    return CACHE / "src" / name


def sha256(path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run() -> None:
    lock = jsonio.load(LOCK)
    repin = set(sys.argv[sys.argv.index("--repin") + 1 :]) if "--repin" in sys.argv else set()
    changed = False
    for src in lock["sources"]:
        dest = cache_path(src["name"])
        if not dest.exists() or src["name"] in repin:
            dest.parent.mkdir(parents=True, exist_ok=True)
            if "://" not in src["url"]:  # vendored snapshot inside content/
                dest.write_bytes((CONTENT / src["url"]).read_bytes())
            else:
                print(f"  downloading {src['name']}")
                req = urllib.request.Request(src["url"], headers={"User-Agent": "hanzi-studio-pipeline"})
                with urllib.request.urlopen(req, timeout=120) as r:
                    dest.write_bytes(r.read())
        digest = sha256(dest)
        if not src["sha256"] or src["name"] in repin:
            src["sha256"] = digest
            changed = True
        elif src["sha256"] != digest:
            raise SystemExit(f"sha256 mismatch for {src['name']}: lock {src['sha256']} != {digest}")
    if changed:
        jsonio.dump(LOCK, lock)
        print("  sources.lock.json updated")
