"""Stage 3: enrich words and build characters (SPEC §15.1.3).

Words: traditional (OpenCC s2tw) + tradDiffers, zhuyin, CC-CEDICT Taiwan readings.
Characters: Make Me a Hanzi decomposition/radical/etymology, stroke data, handwriting-list flag.
"""

import csv
import gzip
import io
import json
import re
import tarfile

import opencc
import yaml

from . import jsonio, registry
from .fetch import cache_path
from .paths import AUTHORED, BUILD
from .pinyin import loose_key, normalize_numbered, to_zhuyin
from .plan import word_index

HAN = re.compile(r"[㐀-鿿豈-﫿]")
# Senses a learner card should not show (CC-CEDICT carries slang, vulgar and archaic senses).
_DROP_SENSE = re.compile(
    r"\((vulgar|slang|archaic|old|dialect|Internet slang|loanword|onom\.)\)|^surname |^abbr\. for|^variant of|^old variant",
    re.I,
)
MAX_MEANINGS = 6


def clean_meanings(meanings: list[str]) -> list[str]:
    kept = [m for m in meanings if not _DROP_SENSE.search(m)]
    return (kept or meanings)[:MAX_MEANINGS]


_TW_PR = re.compile(r"Taiwan pr\. \[([^\]]+)\]")


def cedict_taiwan() -> dict[tuple[str, str], str]:
    """(simp, loose pinyin) → Taiwan reading, from 'Taiwan pr. [..]' notes."""
    out = {}
    with gzip.open(cache_path("cc-cedict"), "rt", encoding="utf-8") as f:
        for line in f:
            if line.startswith("#"):
                continue
            m = re.match(r"^(\S+) (\S+) \[([^\]]+)\] /(.*)/$", line.strip())
            if not m:
                continue
            tw = _TW_PR.search(m.group(4))
            if tw:
                reading = normalize_numbered(re.sub(r"([1-5])(?=[a-zü])", r"\1 ", tw.group(1).lower()))
                out[(m.group(2), loose_key(m.group(3)))] = reading
    return out


def stroke_data(chars: set[str]) -> dict[str, dict]:
    out = {}
    with tarfile.open(cache_path("hanzi-writer-data"), "r:gz") as t:
        for member in t.getmembers():
            name = member.name.removeprefix("package/").removesuffix(".json")
            if len(name) == 1 and name in chars:
                out[name] = json.loads(t.extractfile(member).read())  # type: ignore[union-attr]
    return out


def mmah() -> dict[str, dict]:
    out = {}
    for line in cache_path("makemeahanzi-dictionary").read_text(encoding="utf-8").splitlines():
        d = json.loads(line)
        out[d["character"]] = d
    return out


def handwriting_list() -> dict[str, int]:
    text = cache_path("hsk30-chars").read_text(encoding="utf-8")
    return {r["Hanzi"]: int(r["WritingLevel"]) for r in csv.DictReader(io.StringIO(text)) if r["WritingLevel"]}


def tw_authored() -> dict:
    """tw_variants.yaml: `readings`, `trad` and `terms` sections (see the file header)."""
    p = AUTHORED / "tw_variants.yaml"
    data = (yaml.safe_load(p.read_text(encoding="utf-8")) if p.exists() else None) or {}
    return {
        "readings": {k: normalize_numbered(v) for k, v in (data.get("readings") or {}).items()},
        "trad": {tuple(k.split(" ", 1)): v for k, v in (data.get("trad") or {}).items()},
        "terms": data.get("terms") or {},
    }


def authored_meanings(words: list[dict]) -> dict[str, list[str]]:
    """Word id → learner glosses from meanings.yaml. An unknown or ambiguous key fails the build."""
    data = yaml.safe_load((AUTHORED / "meanings.yaml").read_text(encoding="utf-8"))
    idx = word_index(words)
    if bad := [k for k in data if k not in idx]:
        raise SystemExit(f"enrich: meanings.yaml has unknown or ambiguous words {bad} (use simp|pinyin)")
    return {idx[k]["id"]: v for k, v in data.items()}


def run() -> None:
    words = jsonio.load(BUILD / "words.normalized.json")
    glosses = authored_meanings(words)
    s2tw = opencc.OpenCC("s2tw")
    tw_pr = cedict_taiwan()
    tw = tw_authored()
    reg = registry.load()

    trad_report = []
    for w in words:
        w["meanings"] = glosses.get(w["id"]) or clean_meanings(w["meanings"])
        w["trad"] = tw["trad"].get((w["simp"], w["pinyin"])) or s2tw.convert(w["simp"])
        if w["trad"] != w["sourceTrad"]:
            trad_report.append((w["simp"], w["trad"], w["sourceTrad"]))
        w["tradDiffers"] = w["trad"] != w["simp"]
        w["zhuyin"] = to_zhuyin(w["pinyin"])
        # CC-CEDICT notes on single characters are sense-specific (从 → zòng), so only words use them.
        cedict = tw_pr.get((w["simp"], loose_key(w["pinyin"]))) if len(w["simp"]) > 1 else None
        reading = tw["readings"].get(w["simp"]) or cedict
        if reading and loose_key(reading) != loose_key(w["pinyin"]):
            w["pinyinTW"] = reading
            w["zhuyinTW"] = to_zhuyin(reading)
        term = tw["terms"].get(w["simp"])
        if term:
            w["twVariant"] = {k: term[k] for k in ("simp", "trad", "note") if term.get(k)}
            w["twVariant"]["pinyin"] = normalize_numbered(term["pinyin"])
        del w["sourceTrad"], w["sourceZhuyin"]

    # Characters in first-appearance order (HSK level, then source order).
    chars: list[str] = []
    for w in sorted(words, key=lambda w: w["hsk3"]):
        for ch in w["simp"]:
            if HAN.match(ch) and ch not in chars:
                chars.append(ch)
    strokes = stroke_data(set(chars))
    dic = mmah()
    hw = handwriting_list()
    characters = []
    for ch in chars:
        d = dic.get(ch, {})
        ety = d.get("etymology")
        characters.append(
            {
                "id": registry.char_id(reg, ch),
                "char": ch,
                "trad": s2tw.convert(ch),
                "strokeCount": len(strokes[ch]["strokes"]) if ch in strokes else 0,
                "radical": d.get("radical", ""),
                "decomposition": d.get("decomposition", ""),
                "definition": d.get("definition", ""),
                "etymology": {k: ety[k] for k in ("type", "hint", "semantic", "phonetic") if ety.get(k)}
                if ety
                else None,
                "handwriting": hw.get(ch) == 1,
                "hsk3": min(w["hsk3"] for w in words if ch in w["simp"]),
            }
        )
    char_ids = {c["char"]: c["id"] for c in characters}
    for w in words:
        w["charIds"] = [char_ids[ch] for ch in w["simp"] if ch in char_ids]
    registry.save(reg)
    jsonio.dump(BUILD / "words.json", words)
    jsonio.dump(BUILD / "characters.json", characters)
    jsonio.dump(BUILD / "strokes.json", {ch: strokes[ch] for ch in chars if ch in strokes}, compact=True)
    jsonio.dump(BUILD / "trad_diffs.json", sorted(trad_report))
    print(
        f"  {len(words)} words, {len(characters)} characters, {len(strokes)} with strokes, "
        f"{sum(c['handwriting'] for c in characters)} handwriting, {sum('pinyinTW' in w for w in words)} TW readings, "
        f"{len(trad_report)} s2tw≠source traditional"
    )
