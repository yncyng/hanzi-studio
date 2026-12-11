from pathlib import Path

CONTENT = Path(__file__).resolve().parent.parent
ROOT = CONTENT.parent
CACHE = CONTENT / "cache"  # downloads; gitignored
BUILD = CONTENT / "cache" / "build"  # intermediate stage output; gitignored
AUTHORED = CONTENT / "authored"
REPORTS = CONTENT / "reports"
REGISTRY = CONTENT / "registry" / "ids.json"
LOCK = CONTENT / "sources.lock.json"
APP_PUBLIC = ROOT / "app" / "public" / "content"

CONTENT_VERSION = 1
# Fixed, so two runs are byte-identical; bump together with CONTENT_VERSION.
GENERATED_AT = "2026-12-12"
STAGES_IN_V1 = (1, 2)
