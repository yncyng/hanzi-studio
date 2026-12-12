"""Stage 2: canonical HSK 1–2 word table with IDs from the registry (SPEC §15.1.2).

Source words (drkameleon) carry several CC-CEDICT-derived forms. Readings come from the official
HSK 3.0 list (ivankra/hsk30, level 1–2 rows only); each official reading of a source word becomes one
word, so true homographs such as 得 dé / de become two words (RESEARCH §1.1). An authored
`readings.yaml` can force a single reading for any word.
"""

import csv
import io
import re

import yaml

from . import jsonio, registry
from .fetch import cache_path
from .paths import AUTHORED, BUILD, REPORTS, STAGES
from .pinyin import loose_key, normalize_numbered, sandhi_equal

_JUNK = re.compile(r"^(surname|variant of|old variant of|see |used in|\(old\)|archaic|Japanese variant)", re.I)


def official_readings(max_level: int) -> dict[str, list[tuple[str, int]]]:
    """simp → [(numbered reading, level)] in list order, from hsk30 rows at level ≤ max_level."""
    out: dict[str, list[tuple[str, int]]] = {}
    text = cache_path("hsk30").read_text(encoding="utf-8")
    for row in csv.DictReader(io.StringIO(text)):
        if not row["Level"].isdigit() or int(row["Level"]) > max_level:
            continue
        for key in filter(None, (row.get("CEDICT") or "").split("/")):
            m = re.match(r"^[^|]+\|([^\[]+)\[([^\]]+)\]$", key.strip())
            if m:
                r = normalize_numbered(m.group(2))
                lst = out.setdefault(m.group(1), [])
                if all(loose_key(r) != loose_key(x) for x, _ in lst):
                    lst.append((r, int(row["Level"])))
    return out


def load_overrides() -> dict[str, str]:
    p = AUTHORED / "readings.yaml"
    if not p.exists():
        return {}
    data = yaml.safe_load(p.read_text(encoding="utf-8")) or {}
    return {k: normalize_numbered(v) for k, v in data.items()}


def _reading(f: dict) -> str:
    return normalize_numbered(f["transcriptions"]["numeric"])


def _clean(f: dict) -> bool:
    return not all(_JUNK.match(m) for m in f["meanings"]) and not f["transcriptions"]["numeric"][:1].isupper()


def form_for(forms: list[dict], reading: str) -> dict | None:
    """The cleanest source form whose reading equals `reading` (exactly, else up to 一/不/neutral sandhi)."""
    for same in (lambda a, b: loose_key(a) == loose_key(b), sandhi_equal):
        hits = [f for f in forms if same(_reading(f), reading)]
        if hits:
            merged = dict(sorted(hits, key=lambda f: not _clean(f))[0])
            # Same reading split across forms (e.g. 只 zhi3 twice): keep the clean forms' meanings together.
            merged["meanings"] = [m for f in hits if _clean(f) for m in f["meanings"]] or merged["meanings"]
            return merged
    return None


def choose(simp: str, forms: list[dict], official: list[tuple[str, int]], override: str | None, level: int):
    """[(form, reading, level, how)] — one per word to emit."""
    if override:
        # A malformed source reading matches nothing; then keep the cleanest form's meanings.
        f = form_for(forms, override) or ([f for f in forms if _clean(f)] or forms)[0]
        return [(f, override, level, "override")]
    out = []
    for reading, lvl in official:
        f = form_for(forms, reading)
        if f is not None:
            out.append((f, _reading(f) if loose_key(_reading(f)) == loose_key(reading) else reading, lvl, "official"))
    if out:
        return out
    if len(forms) == 1:
        return [(forms[0], _reading(forms[0]), level, "only")]
    good = [f for f in forms if _clean(f)] or forms
    return [(good[0], _reading(good[0]), level, "fallback")]


def run() -> None:
    official = official_readings(max(STAGES))
    overrides = load_overrides()
    reg = registry.load()
    old_level = {
        e["s"]: min(int(x[1:]) for x in e["l"] if x.startswith("o"))
        for e in jsonio.load(cache_path("hsk-vocab-complete"))
        if any(x.startswith("o") for x in e["l"])
    }
    words, report, seen = [], [], set()
    source_counts = {}
    for level in STAGES:
        src = jsonio.load(cache_path(f"hsk-vocab-new-{level}"))
        source_counts[level] = len(src)
        for entry in src:
            simp = entry["simplified"]
            picks = choose(simp, entry["forms"], official.get(simp, []), overrides.get(simp), level)
            if len(entry["forms"]) > 1 or len(picks) > 1 or picks[0][3] in ("fallback", "override"):
                forms = [f["transcriptions"]["numeric"] for f in entry["forms"]]
                report.append((level, simp, picks[0][3], " / ".join(p[1] for p in picks), forms))
            for form, pinyin, lvl, _how in picks:
                key = (simp, loose_key(pinyin))
                if key in seen:
                    continue
                seen.add(key)
                words.append(
                    {
                        "id": registry.word_id(reg, simp, pinyin),
                        "simp": simp,
                        "pinyin": pinyin,
                        "meanings": form["meanings"],
                        "classifiers": form["classifiers"],
                        "pos": entry.get("pos", []),
                        # 行 háng is official HSK 3 though 行 is listed at 1. 过 guo5 (official 2) stays with 过 in HSK 1.
                        "hsk3": lvl if lvl > 2 else min(lvl, level),
                        "hsk2": old_level.get(simp),
                        "freqRank": entry.get("frequency"),
                        "sourceTrad": form["traditional"],
                        "sourceZhuyin": form["transcriptions"]["bopomofo"],
                    }
                )
    registry.save(reg)
    jsonio.dump(BUILD / "words.normalized.json", words)
    jsonio.dump(BUILD / "source_counts.json", source_counts)
    lines = [
        "# Reading choices",
        "",
        "Words whose source entry had several readings, or that were split into homographs.",
        "",
        "| L | Word | How | Chosen | Source forms |",
        "|---|---|---|---|---|",
    ]
    for level, simp, how, py, forms in sorted(report, key=lambda r: (r[2] != "fallback", "/" not in r[3], r[0], r[1])):
        lines.append(f"| {level} | {simp} | {how} | {py} | {', '.join(forms)} |")
    REPORTS.mkdir(parents=True, exist_ok=True)
    (REPORTS / "readings.md").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    n_fb = sum(1 for r in report if r[2] == "fallback")
    n_split = sum(1 for r in report if "/" in r[3])
    print(f"  {len(words)} words; {n_split} homographs split, {n_fb} fallbacks (see reports/readings.md)")
