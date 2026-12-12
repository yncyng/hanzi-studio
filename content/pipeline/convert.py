"""Stage 6: traditional sentences with OpenCC s2twp, plus two checks (SPEC §15.1.6, R8): the t2s round trip,
and that each word's own traditional form (or its Taiwan term) appears in the sentence.

Mismatches are not errors; they go to reports/convert-review.md for a human to triage. A reviewed
override can be recorded in authored/sentences/trad_overrides.yaml (simp: trad).
"""

import opencc
import yaml

from . import jsonio
from .paths import AUTHORED, BUILD, REPORTS


def run() -> None:
    sentences = jsonio.load(BUILD / "sentences.json")
    s2twp = opencc.OpenCC("s2twp")
    tw2s = opencc.OpenCC("tw2sp")
    p = AUTHORED / "sentences" / "trad_overrides.yaml"
    forms = {
        w["id"]: {w["trad"], w.get("twVariant", {}).get("trad", w["trad"])}
        for w in jsonio.load(BUILD / "words.planned.json")
    }
    overrides = (yaml.safe_load(p.read_text(encoding="utf-8")) or {}) if p.exists() else {}
    review = []
    for s in sentences:
        trad = overrides.get(s["simp"]) or s2twp.convert(s["simp"])
        s["trad"] = trad
        back = tw2s.convert(trad)
        wrong_word = any(all(f not in trad for f in forms[i]) for i in s["wordIds"])
        if (back != s["simp"] or wrong_word) and s["simp"] not in overrides:
            review.append((s["id"], s["simp"], trad, back))
    jsonio.dump(BUILD / "sentences.json", sentences)
    lines = [
        "# OpenCC round-trip review",
        "",
        "Sentences whose s2twp → tw2sp round trip does not return the original, or that miss the traditional",
        "form of one of their words (幹 for 乾). s2twp also swaps mainland terms for Taiwan ones, so some rows",
        "are expected; fix real errors in `trad_overrides.yaml`.",
        "",
        "| ID | Simplified | Traditional | Round trip |",
        "|---|---|---|---|",
    ]
    lines += [f"| {i} | {s} | {t} | {b} |" for i, s, t, b in review]
    (REPORTS / "convert-review.md").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(f"  {len(sentences)} traditional sentences, {len(review)} differences for review")
