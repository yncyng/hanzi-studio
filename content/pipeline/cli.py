"""`uv run pipeline <stage>`; `all` runs every stage in order (SPEC §15.1)."""

import sys

STAGES: dict[str, object] = {}


def main() -> None:
    args = sys.argv[1:]
    if not args or args[0] not in [*STAGES, "all"]:
        print(f"usage: pipeline <{'|'.join([*STAGES, 'all'])}>")
        sys.exit(2)
    names = list(STAGES) if args[0] == "all" else [args[0]]
    for name in names:
        print(f"== {name}")
        STAGES[name]()  # type: ignore[operator]
