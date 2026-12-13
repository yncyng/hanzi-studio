"""Stage 4: read authored lessons and check the ordering rules (SPEC §4.2, §15.1.4).

Rule 1 (components before compounds) is checked on the *semantic and phonetic* components that
Make Me a Hanzi records in a character's etymology, when that component is itself a v1 character from
the same or an earlier stage. Purely graphic pieces (一 in 上) are not teaching dependencies.
"""

import yaml

from . import jsonio, registry
from .paths import AUTHORED, BUILD, STAGES


def word_index(words: list[dict]) -> dict[str, dict]:
    """Lookup by 'simp|pinyin', and by 'simp' when only one reading belongs to its lowest level (了 is le5, not liao3)."""
    idx: dict[str, dict] = {}
    lowest: dict[str, list[dict]] = {}
    for w in words:
        same = lowest.setdefault(w["simp"], [])
        if same and w["hsk3"] < same[0]["hsk3"]:
            same.clear()
        if not same or w["hsk3"] == same[0]["hsk3"]:
            same.append(w)
    for w in words:
        idx[f"{w['simp']}|{w['pinyin']}"] = w
        idx[f"{w['simp']}|{w['pinyin'].replace(' ', '')}"] = w  # sentence tokens can't contain spaces
    return idx | {simp: same[0] for simp, same in lowest.items() if len(same) == 1}


def load_lessons(stage: int) -> list[dict]:
    p = AUTHORED / "lessons" / f"hsk{stage}.yaml"
    return yaml.safe_load(p.read_text(encoding="utf-8"))["lessons"] if p.exists() else []


def load_exempt(stage: int) -> list[str]:
    p = AUTHORED / "lessons" / f"hsk{stage}.yaml"
    return (yaml.safe_load(p.read_text(encoding="utf-8")) or {}).get("coverageExempt", []) if p.exists() else []


def load_grammar(stage: int) -> dict[str, dict]:
    p = AUTHORED / "grammar" / f"hsk{stage}.yaml"
    return (yaml.safe_load(p.read_text(encoding="utf-8")) or {}).get("points", {}) if p.exists() else {}


def build(words: list[dict], chars: list[dict]) -> tuple[list[dict], list[str], list[str]]:
    """Return (lessons, errors, notes). Mutates words (lessonId) and chars (firstLessonId)."""
    reg = registry.load()
    idx = word_index(words)
    char_by = {c["char"]: c for c in chars}
    errs: list[str] = []
    notes: list[str] = []
    lessons: list[dict] = []
    seen: dict[str, str] = {}
    gindex = 0
    for stage in STAGES:
        grammar = load_grammar(stage)
        for n, spec in enumerate(load_lessons(stage), start=1):
            gindex += 1
            lid = registry.get(reg, "l", f"{stage}|{n:03d}")
            word_ids = []
            for key in spec["words"]:
                w = idx.get(key)
                if w is None:
                    errs.append(f"hsk{stage} lesson {n}: unknown or ambiguous word {key!r} (use simp|pinyin)")
                    continue
                if w["id"] in seen:
                    errs.append(f"hsk{stage} lesson {n}: {key} already in {seen[w['id']]}")
                    continue
                if w["hsk3"] != stage:
                    errs.append(f"hsk{stage} lesson {n}: {key} is an HSK {w['hsk3']} word")
                seen[w["id"]] = lid
                w["lessonId"] = lid
                word_ids.append(w["id"])
            new_chars = []
            for wid in word_ids:
                w = next(x for x in words if x["id"] == wid)
                for ch in w["simp"]:
                    c = char_by.get(ch)
                    if c and "firstLessonId" not in c:
                        c["firstLessonId"] = lid
                        c["_lessonIndex"] = gindex
                        new_chars.append(c["id"])
            g = spec.get("grammar")
            if g and g not in grammar:
                errs.append(f"hsk{stage} lesson {n}: grammar {g!r} not in grammar/hsk{stage}.yaml")
            if not 5 <= len(word_ids) <= 12:
                notes.append(f"hsk{stage} lesson {n} has {len(word_ids)} words")
            lessons.append(
                {
                    "id": lid,
                    "stage": stage,
                    "index": gindex,
                    "title": spec["title"],
                    "theme": spec["theme"],
                    "wordIds": word_ids,
                    "newCharIds": new_chars,
                    "grammarId": registry.get(reg, "g", f"{stage}|{g}") if g and g in grammar else None,
                    "_grammarKey": g,
                }
            )
    # Rule 4: every word of a planned stage is in exactly one lesson.
    planned = {s for s in STAGES if load_lessons(s)}
    for w in words:
        if w["hsk3"] in planned and w["id"] not in seen:
            errs.append(f"{w['simp']}|{w['pinyin']} (HSK {w['hsk3']}) is in no lesson")
    # Rule 1: semantic/phonetic components first.
    for c in chars:
        if "_lessonIndex" not in c:
            continue
        ety = c.get("etymology") or {}
        for role in ("semantic", "phonetic"):
            comp = char_by.get(ety.get(role) or "")
            if not comp or comp is c or comp["hsk3"] > c["hsk3"] or "_lessonIndex" not in comp:
                continue
            if comp["_lessonIndex"] > c["_lessonIndex"]:
                errs.append(
                    f"{c['char']} (lesson {c['_lessonIndex']}) is taught before its {role} component "
                    f"{comp['char']} (lesson {comp['_lessonIndex']})"
                )
    registry.save(reg)
    return lessons, errs, notes


def run() -> None:
    words = jsonio.load(BUILD / "words.json")
    chars = jsonio.load(BUILD / "characters.json")
    lessons, errs, notes = build(words, chars)
    for n in notes:
        print(f"  note: {n}")
    if errs:
        print("\n".join(f"  ✕ {e}" for e in errs[:80]))
        raise SystemExit(f"plan: {len(errs)} problem(s)")
    for c in chars:
        c.pop("_lessonIndex", None)
    jsonio.dump(BUILD / "lessons.json", lessons)
    jsonio.dump(BUILD / "words.planned.json", words)
    jsonio.dump(BUILD / "characters.planned.json", chars)
    print(f"  {len(lessons)} lessons, {sum(len(lesson['wordIds']) for lesson in lessons)} words placed")
