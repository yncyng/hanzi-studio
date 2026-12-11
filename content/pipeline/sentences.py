"""Stage 5: authored sentences (SPEC §15.1.5, §15.2).

Authored sentence files are `sentences/hsk{N}/*.yaml`, mapping a lesson number to lines of the form

    tokens | English [| alternative order ; alternative order]

(fields separated by a spaced " | ").

Tokens are separated by spaces and are word-bank tiles (the curated segmentation); a homograph token
is written `simp|pinyin`. Punctuation tokens are kept for display but are not tiles. Grammar examples
from `grammar/hsk{N}.yaml` are added to the lesson that teaches the point.
"""

import yaml

from . import jsonio, registry
from .paths import AUTHORED, BUILD, STAGES_IN_V1
from .plan import load_exempt, load_grammar, word_index

PUNCT = set("，。？！、：；“”…—《》")
# Bound forms that never stand alone as a tile, so they can't be counted in sentences.
# Lesson files can add more under `coverageExempt` (words taught early as character components).
COVERAGE_EXEMPT = {"们", "子"}
WINDOW = 4  # a new word must appear in ≥ 2 sentences in its own lesson or the next 3


def parse_line(line: str) -> tuple[list[str], str, list[list[str]]]:
    """Fields are separated by " | " (spaced); a bare "|" inside a token marks simp|pinyin."""
    parts = [p.strip() for p in line.split(" | ")]
    if len(parts) < 2 or not parts[1]:
        raise ValueError(f"no English in {line!r}")
    alts = [a.split() for a in parts[2].split(";")] if len(parts) > 2 else []
    return parts[0].split(), parts[1], alts


def load_authored(stage: int) -> dict[int, list[str]]:
    out: dict[int, list[str]] = {}
    for p in sorted((AUTHORED / "sentences" / f"hsk{stage}").glob("*.yaml")):
        for k, lines in (yaml.safe_load(p.read_text(encoding="utf-8")) or {}).items():
            out.setdefault(int(k), []).extend(lines or [])
    return out


def build(words: list[dict], lessons: list[dict]) -> tuple[list[dict], list[str]]:
    reg = registry.load()
    idx = word_index(words)
    by_id = {w["id"]: w for w in words}
    lesson_index = {lesson["id"]: lesson["index"] for lesson in lessons}
    errs: list[str] = []
    sentences: list[dict] = []
    seen_text: set[str] = set()
    for stage in STAGES_IN_V1:
        stage_lessons = [lesson for lesson in lessons if lesson["stage"] == stage]
        if not stage_lessons:
            continue
        grammar = load_grammar(stage)
        authored = load_authored(stage)
        exempt = COVERAGE_EXEMPT | set(load_exempt(stage))
        for n, lesson in enumerate(stage_lessons, start=1):
            lines: list[tuple[str, str | None]] = []
            g = lesson.get("_grammarKey")
            if g:
                lines += [(ex, lesson["grammarId"]) for ex in grammar[g].get("examples", [])]
            lines += [(line, None) for line in authored.get(n, [])]
            lesson["sentenceIds"] = []
            for line, gid in lines:
                try:
                    toks, en, alts = parse_line(line)
                except ValueError as e:
                    errs.append(f"hsk{stage} L{n}: {e}")
                    continue
                word_ids: list[str] = []
                tiles: list[str] = []
                py: list[str] = []
                simp = ""
                bad = False
                for t in toks:
                    if t in PUNCT:
                        simp += t
                        py.append(t)
                        continue
                    w = idx.get(t)
                    if w is None:
                        errs.append(f"hsk{stage} L{n}: unknown token {t!r} in {line!r}")
                        bad = True
                        continue
                    li = lesson_index.get(w.get("lessonId", ""), 10**6)
                    if li > lesson["index"]:
                        errs.append(f"hsk{stage} L{n}: {t} is taught in lesson {li} — {line!r}")
                        bad = True
                    simp += w["simp"]
                    tiles.append(w["simp"])
                    py.append(w["pinyin"])
                    if w["id"] not in word_ids:
                        word_ids.append(w["id"])
                for alt in alts:
                    if sorted(alt) != sorted(t.split("|")[0] for t in toks if t not in PUNCT):
                        errs.append(f"hsk{stage} L{n}: alternative order {' '.join(alt)!r} uses different tiles")
                if bad:
                    continue
                if simp in seen_text:
                    errs.append(f"hsk{stage} L{n}: duplicate sentence {simp}")
                    continue
                seen_text.add(simp)
                sid = registry.get(reg, "s", simp)
                sentences.append(
                    {
                        "id": sid,
                        "simp": simp,
                        "pinyin": " ".join(py),
                        "en": en,
                        "tokens": tiles,
                        **({"acceptedOrders": alts} if alts else {}),
                        "wordIds": word_ids,
                        "minLessonIndex": max(lesson_index[by_id[i]["lessonId"]] for i in word_ids),
                        "lessonId": lesson["id"],
                        **({"grammarId": gid} if gid else {}),
                        "source": "authored",
                    }
                )
                lesson["sentenceIds"].append(sid)
            if len(lesson["sentenceIds"]) < 5:
                errs.append(f"hsk{stage} L{n} ({lesson['title']}): {len(lesson['sentenceIds'])} sentences, need ≥ 5")
        # Coverage: every new word in ≥ 2 sentences within its lesson or the next 3.
        sent_by_lesson: dict[int, list[dict]] = {}
        for s in sentences:
            sent_by_lesson.setdefault(lesson_index[s["lessonId"]], []).append(s)
        for lesson in stage_lessons:
            window = [s for i in range(lesson["index"], lesson["index"] + WINDOW) for s in sent_by_lesson.get(i, [])]
            for wid in lesson["wordIds"]:
                w = by_id[wid]
                if w["simp"] in exempt:
                    continue
                uses = sum(wid in s["wordIds"] for s in window)
                if uses < 2:
                    errs.append(
                        f"hsk{stage} L{lesson['index'] - stage_lessons[0]['index'] + 1}: "
                        f"{w['simp']}|{w['pinyin']} used in {uses} sentence(s) in its window"
                    )
    registry.save(reg)
    return sentences, errs


def run() -> None:
    words = jsonio.load(BUILD / "words.planned.json")
    lessons = jsonio.load(BUILD / "lessons.json")
    sentences, errs = build(words, lessons)
    if errs:
        print("\n".join(f"  ✕ {e}" for e in errs[:150]))
        raise SystemExit(f"sentences: {len(errs)} problem(s)")
    jsonio.dump(BUILD / "sentences.json", sentences)
    jsonio.dump(BUILD / "lessons.json", lessons)
    print(f"  {len(sentences)} sentences")
