"""Stage 10: write app/public/content/v{N}/ and the coverage report (SPEC §15.1.10)."""

import shutil
import tarfile

from . import jsonio, registry
from .audio import AUDIO_INDEX
from .fetch import cache_path
from .paths import APP_PUBLIC, BUILD, CONTENT_VERSION, GENERATED_AT, LOCK, REPORTS, STAGES_IN_V1
from .pinyin import to_zhuyin
from .plan import load_grammar


def stroke_file(ch: str) -> str:
    return f"strokes/{ord(ch):x}.json"


def grammar_points(lessons: list[dict], sentences: list[dict]) -> list[dict]:
    out = []
    for stage in STAGES_IN_V1:
        points = load_grammar(stage)
        for lesson in lessons:
            key = lesson.get("_grammarKey")
            if lesson["stage"] != stage or not key:
                continue
            g = points[key]
            out.append(
                {
                    "id": lesson["grammarId"],
                    "level": stage,
                    "title": g["title"],
                    "pattern": g["pattern"],
                    "explanation": g["explanation"],
                    "official": g.get("official", []),
                    "exampleIds": [x["id"] for x in sentences if x.get("grammarId") == lesson["grammarId"]],
                }
            )
    return out


def attach_audio(words: list[dict], sentences: list[dict]) -> list[dict]:
    """Add audio paths from the committed audio index and describe the downloadable packs (§11.1)."""
    if not AUDIO_INDEX.exists():
        return []
    idx = jsonio.load(AUDIO_INDEX)
    out = APP_PUBLIC / f"v{CONTENT_VERSION}"
    for w in words:
        if w["id"] in idx["words"]:
            w["audio"] = idx["words"][w["id"]]
    for s in sentences:
        if s["id"] in idx["sentences"]:
            s["audio"] = idx["sentences"][s["id"]]
    stage_of = {x["id"]: x["stage"] for x in jsonio.load(BUILD / "lessons.json")}
    files: dict[str, list[str]] = {"syllables": [f"audio/syllables/{y}.ogg" for y in idx["syllables"]]}
    for w in words:
        if "audio" in w:
            files.setdefault(f"hsk{w['hsk3']}-audio", []).append(w["audio"]["cn"])
    for s in sentences:
        if "audio" in s:
            files.setdefault(f"hsk{stage_of[s['lessonId']]}-audio", []).append(s["audio"]["cn"])
    # §6.2 Syllable list for tone drills: only syllables that have a human recording.
    reg = registry.load()
    syllables = []
    for y in idx["syllables"]:
        base, tone = y[:-1].replace("v", "ü"), int(y[-1])
        try:
            zy = to_zhuyin(f"{base}{tone}")
        except ValueError:
            continue
        syllables.append(
            {
                "id": registry.get(reg, "y", f"{base}{tone}"),
                "pinyin": f"{base}{tone}",
                "tone": tone,
                "zhuyin": zy,
                "audio": f"audio/syllables/{y}.ogg",
            }
        )
    registry.save(reg)
    jsonio.dump(out / "syllables.json", syllables, compact=True)
    packs = []
    for pid in sorted(files):
        present = [f for f in sorted(files[pid]) if (out / f).exists()]
        jsonio.dump(out / "audio" / "packs" / f"{pid}.json", present)
        packs.append({"id": pid, "files": len(present), "bytes": sum((out / f).stat().st_size for f in present)})
    return packs


def run() -> None:
    planned = (BUILD / "words.planned.json").exists() and (BUILD / "sentences.json").exists()
    words = jsonio.load(BUILD / ("words.planned.json" if planned else "words.json"))
    chars = jsonio.load(BUILD / ("characters.planned.json" if planned else "characters.json"))
    lessons = jsonio.load(BUILD / "lessons.json") if planned else []
    sentences = jsonio.load(BUILD / "sentences.json") if planned else []
    grammar = grammar_points(lessons, sentences)
    packs = attach_audio(words, sentences)
    for lesson in lessons:
        lesson.pop("_grammarKey", None)
        if lesson["grammarId"] is None:
            del lesson["grammarId"]
    strokes = jsonio.load(BUILD / "strokes.json")
    out = APP_PUBLIC / f"v{CONTENT_VERSION}"
    if (out / "strokes").exists():
        shutil.rmtree(out / "strokes")
    counts: dict[str, int] = {}
    for stage in STAGES_IN_V1:
        sw = [w for w in words if w["hsk3"] == stage]
        sc = [c for c in chars if c["hsk3"] == stage]
        sl = [x for x in lessons if x["stage"] == stage]
        lesson_ids = {x["id"] for x in sl}
        ss = [x for x in sentences if x["lessonId"] in lesson_ids]
        sg = [x for x in grammar if x["level"] == stage]
        bundle = {"stage": stage, "words": sw, "characters": sc, "lessons": sl, "sentences": ss, "grammar": sg}
        jsonio.dump(out / f"hsk{stage}.json", bundle, compact=True)
        for k, v in bundle.items():
            if isinstance(v, list):
                counts[f"hsk{stage}.{k}"] = len(v)
    for ch, data in strokes.items():
        jsonio.dump(out / stroke_file(ch), data, compact=True)
    with tarfile.open(cache_path("hanzi-writer-data"), "r:gz") as t:  # the Arphic PL must ship with the data
        (out / "strokes" / "ARPHICPL.TXT").write_bytes(t.extractfile("package/ARPHICPL.TXT").read())
    lock = jsonio.load(LOCK)
    manifest = {
        "version": CONTENT_VERSION,
        "generatedAt": GENERATED_AT,
        "counts": counts,
        "stages": list(STAGES_IN_V1),
        "sources": [{k: s[k] for k in ("name", "version", "license", "sha256")} for s in lock["sources"]],
        "packs": packs,
    }
    jsonio.dump(out / "manifest.json", manifest)
    write_coverage(words, chars)
    print(f"  wrote {out} ({len(strokes)} stroke files)")


def write_coverage(words: list[dict], chars: list[dict]) -> None:
    src = jsonio.load(BUILD / "source_counts.json")
    lines = ["# Content coverage", "", f"Content version {CONTENT_VERSION}.", ""]
    lines += ["| Stage | Source words | Emitted words | New characters | Handwriting chars |", "|---|---|---|---|---|"]
    for stage in STAGES_IN_V1:
        lines.append(
            f"| HSK {stage} | {src[str(stage)]} | {sum(w['hsk3'] == stage for w in words)} | "
            f"{sum(c['hsk3'] == stage for c in chars)} | {sum(c['hsk3'] == stage and c['handwriting'] for c in chars)} |"
        )
    lines += [
        "",
        "Emitted words exceed source words where one source entry has two official HSK readings",
        "(homographs such as 得 dé / de); see `readings.md`.",
        "",
        f"- Characters: {len(chars)} (all with stroke data: {all(c['strokeCount'] > 0 for c in chars)})",
        f"- Traditional form differs: {sum(w['tradDiffers'] for w in words)} words",
        f"- Taiwan readings: {sum('pinyinTW' in w for w in words)} words",
        f"- Taiwan terms: {sum('twVariant' in w for w in words)} words",
        f"- With etymology: {sum(bool(c['etymology']) for c in chars)} characters",
        "",
        "## Taiwan readings",
        "",
    ]
    lines += [f"- {w['simp']} {w['pinyin']} → {w['pinyinTW']}" for w in words if "pinyinTW" in w]
    lines += ["", "## Traditional forms that differ from the source list (OpenCC s2tw is used)", ""]
    lines += [f"- {s} → {a} (source: {b})" for s, a, b in jsonio.load(BUILD / "trad_diffs.json")]
    REPORTS.mkdir(parents=True, exist_ok=True)
    (REPORTS / "coverage.md").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
