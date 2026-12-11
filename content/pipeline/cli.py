"""`uv run pipeline <stage>`; `all` runs every stage in order (SPEC §15.1)."""

import sys
from collections.abc import Callable

from . import convert, emit, enrich, fetch, fonts, normalize, plan, sentences, validate

STAGES: dict[str, Callable[[], None]] = {
    "fetch": fetch.run,
    "normalize": normalize.run,
    "enrich": enrich.run,
    "plan": plan.run,
    "sentences": sentences.run,
    "convert": convert.run,
    "validate": validate.run,
    "fonts": fonts.run,
    "emit": emit.run,
}


def main() -> None:
    args = sys.argv[1:]
    if not args or args[0] not in [*STAGES, "all"]:
        print(f"usage: pipeline <{'|'.join([*STAGES, 'all'])}>")
        sys.exit(2)
    names = list(STAGES) if args[0] == "all" else [args[0]]
    for name in names:
        print(f"== {name}")
        STAGES[name]()
