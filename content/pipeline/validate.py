"""Stage 7: validation rules that fail the build (SPEC §15.1.7). Lesson and sentence rules join in M3."""

import re

from . import jsonio
from .paths import APP_PUBLIC, BUILD, CONTENT_VERSION, LOCK
from .pinyin import is_valid

HAN = re.compile(r"[\u3400-\u9fff]")


def check_words_and_chars(words: list[dict], chars: list[dict], strokes: dict) -> list[str]:
    errs = []
    ids = [w["id"] for w in words]
    if len(ids) != len(set(ids)):
        errs.append("duplicate word ids")
    for w in words:
        if not is_valid(w["pinyin"]):
            errs.append(f"{w['id']} {w['simp']}: invalid pinyin {w['pinyin']!r}")
        elif len(w["pinyin"].split()) != len(HAN.findall(w["simp"])):
            errs.append(f"{w['id']} {w['simp']}: {len(w['pinyin'].split())} syllables for {w['simp']}")
        if w.get("pinyinTW") and not is_valid(w["pinyinTW"]):
            errs.append(f"{w['id']} {w['simp']}: invalid pinyinTW {w['pinyinTW']!r}")
        if not w["meanings"]:
            errs.append(f"{w['id']} {w['simp']}: no meanings")
    for c in chars:
        if c["char"] not in strokes:
            errs.append(f"{c['id']} {c['char']}: no stroke data")
    return errs


def check_stable_ids(words: list[dict], chars: list[dict]) -> list[str]:
    """IDs are stable compared with the previously emitted version: nothing may disappear or change key."""
    prev_dir = APP_PUBLIC / f"v{CONTENT_VERSION}"
    errs = []
    now = {w["id"]: (w["simp"], w["pinyin"]) for w in words} | {c["id"]: (c["char"],) for c in chars}
    for f in sorted(prev_dir.glob("hsk*.json")):
        prev = jsonio.load(f)
        for item in prev.get("words", []) + prev.get("characters", []):
            key = (item["simp"], item["pinyin"]) if "simp" in item else (item["char"],)
            if item["id"] not in now:
                errs.append(f"id {item['id']} {key} disappeared (suspend it via content.migrate instead)")
            elif now[item["id"]][0] != key[0]:
                errs.append(f"id {item['id']} changed from {key} to {now[item['id']]}")
    return errs


def check_licences() -> list[str]:
    return [
        f"source {s['name']} has no licence or sha256"
        for s in jsonio.load(LOCK)["sources"]
        if not (s.get("license") and s.get("sha256"))
    ]


def run() -> None:
    words = jsonio.load(BUILD / "words.json")
    chars = jsonio.load(BUILD / "characters.json")
    strokes = jsonio.load(BUILD / "strokes.json")
    errs = check_words_and_chars(words, chars, strokes) + check_stable_ids(words, chars) + check_licences()
    if errs:
        print("\n".join(f"  ✕ {e}" for e in errs[:100]))
        raise SystemExit(f"validate: {len(errs)} problem(s)")
    print(f"  ok: {len(words)} words, {len(chars)} characters")
