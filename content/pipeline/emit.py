"""Stage 10: write app/public/content/v{N}/ and the coverage report (SPEC §15.1.10)."""

import shutil

from . import jsonio
from .paths import APP_PUBLIC, BUILD, CONTENT_VERSION, GENERATED_AT, LOCK, REPORTS, STAGES_IN_V1


def stroke_file(ch: str) -> str:
    return f"strokes/{ord(ch):x}.json"


def run() -> None:
    words = jsonio.load(BUILD / "words.json")
    chars = jsonio.load(BUILD / "characters.json")
    strokes = jsonio.load(BUILD / "strokes.json")
    out = APP_PUBLIC / f"v{CONTENT_VERSION}"
    if (out / "strokes").exists():
        shutil.rmtree(out / "strokes")
    counts: dict[str, int] = {}
    for stage in STAGES_IN_V1:
        sw = [w for w in words if w["hsk3"] == stage]
        sc = [c for c in chars if c["hsk3"] == stage]
        jsonio.dump(out / f"hsk{stage}.json", {"stage": stage, "words": sw, "characters": sc}, compact=True)
        counts[f"hsk{stage}.words"] = len(sw)
        counts[f"hsk{stage}.characters"] = len(sc)
    for ch, data in strokes.items():
        jsonio.dump(out / stroke_file(ch), data, compact=True)
    lock = jsonio.load(LOCK)
    manifest = {
        "version": CONTENT_VERSION,
        "generatedAt": GENERATED_AT,
        "counts": counts,
        "stages": list(STAGES_IN_V1),
        "sources": [{k: s[k] for k in ("name", "version", "license", "sha256")} for s in lock["sources"]],
        "packs": [],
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
