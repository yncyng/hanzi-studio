"""Stage 6: traditional sentences with OpenCC s2twp, plus a t2s round-trip check (SPEC §15.1.6, R8).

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
    overrides = (yaml.safe_load(p.read_text(encoding="utf-8")) or {}) if p.exists() else {}
    review = []
    for s in sentences:
        trad = overrides.get(s["simp"]) or s2twp.convert(s["simp"])
        s["trad"] = trad
        back = tw2s.convert(trad)
        if back != s["simp"] and s["simp"] not in overrides:
            review.append((s["id"], s["simp"], trad, back))
    jsonio.dump(BUILD / "sentences.json", sentences)
    lines = [
        "# OpenCC round-trip review",
        "",
        "Sentences whose s2twp → tw2sp round trip does not return the original. s2twp also swaps mainland",
        "terms for Taiwan ones, so most rows are expected; fix real errors in `trad_overrides.yaml`.",
        "",
        "| ID | Simplified | Traditional | Round trip |",
        "|---|---|---|---|",
    ]
    lines += [f"| {i} | {s} | {t} | {b} |" for i, s, t, b in review]
    (REPORTS / "convert-review.md").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(f"  {len(sentences)} traditional sentences, {len(review)} round-trip differences for review")
