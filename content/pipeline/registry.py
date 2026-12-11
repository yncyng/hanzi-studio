"""Append-only stable ID registry (SPEC §6.1): natural key → ID. Entries are never removed or renumbered.

A typo fix that changes a natural key is handled by adding an alias entry that maps the new key to the
existing ID (`aliases`), so review history is never orphaned.
"""

from . import jsonio
from .paths import REGISTRY

PREFIX = {"w": "w_", "c": "c_", "s": "s_", "g": "g_", "l": "l_", "y": "y_"}


def load() -> dict:
    if REGISTRY.exists():
        return jsonio.load(REGISTRY)
    return {"ids": {}, "aliases": {}, "next": {k: 1 for k in PREFIX}}


def save(reg: dict) -> None:
    jsonio.dump(REGISTRY, reg)


def get(reg: dict, kind: str, natural: str) -> str:
    key = f"{kind}|{natural}"
    if key in reg["aliases"]:
        key = reg["aliases"][key]
    if key not in reg["ids"]:
        n = reg["next"][kind]
        reg["ids"][key] = f"{PREFIX[kind]}{n:06d}"
        reg["next"][kind] = n + 1
    return reg["ids"][key]


def word_id(reg: dict, simp: str, pinyin: str) -> str:
    return get(reg, "w", f"{simp}|{pinyin}")


def char_id(reg: dict, char: str) -> str:
    return get(reg, "c", char)
