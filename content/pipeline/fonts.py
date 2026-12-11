"""Stage 9: subset the Noto fonts to the characters the app can show (SPEC §15.1.9, §17.2).

Output: app/public/content/v{N}/fonts/*.woff2 and fonts.css. Variable weight axes are pinned to a
small range to keep the total under the 1.5 MB budget.
"""

import re
from io import BytesIO

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

from . import jsonio
from .fetch import cache_path
from .paths import APP_PUBLIC, BUILD, CONTENT_VERSION, ROOT

BUDGET = 1_500_000
HAN = re.compile(r"[　-〿㐀-鿿＀-￯ㄅ-ㄯˇˊˋ˙]")
PINYIN = "āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙ"
LATIN = (
    "".join(chr(c) for c in range(0x20, 0x7F))
    + "".join(chr(c) for c in range(0xA0, 0x100))
    + PINYIN
    + "–—‘’“”…·•→←↑↓×✓✕¥€"
)

# (output name, source, css family, weight range, text selector)
FACES = [
    ("serif-sc", "noto-serif-sc", "Noto Serif SC", (400, 600), "simp"),
    ("serif-tc", "noto-serif-tc", "Noto Serif TC", (400, 400), "trad"),
    ("sans-sc", "noto-sans-sc", "Noto Sans SC", (400, 400), "ui"),
    ("sans", "noto-sans", "Noto Sans", (400, 600), "latin"),
]


def content_text() -> dict[str, str]:
    words = jsonio.load(BUILD / "words.planned.json")
    sents = jsonio.load(BUILD / "sentences.json") if (BUILD / "sentences.json").exists() else []
    simp = "".join(w["simp"] + (w.get("twVariant") or {}).get("simp", "") for w in words)
    simp += "".join(s["simp"] for s in sents) + "学汉字工作室"
    trad = "".join(w["trad"] + (w.get("twVariant") or {}).get("trad", "") for w in words)
    trad += "".join(s.get("trad", "") for s in sents)
    zhuyin = "".join(w["zhuyin"] + w.get("zhuyinTW", "") for w in words)
    ui = ""
    for p in sorted((ROOT / "app" / "src").rglob("*.tsx")):
        ui += "".join(HAN.findall(p.read_text(encoding="utf-8")))
    grammar_han = ""
    for p in sorted((ROOT / "content" / "authored" / "grammar").glob("*.yaml")):
        grammar_han += "".join(HAN.findall(p.read_text(encoding="utf-8")))
    return {
        # Serif headings also set English text, so the serif faces carry Latin too.
        "simp": "".join(sorted(set(simp + "，。？！、：；“”《》…" + LATIN))),
        "trad": "".join(sorted(set(trad + "，。？！、：；「」『』…" + zhuyin))),
        "ui": "".join(sorted(set(ui + grammar_han + simp + zhuyin + "，。？！、：；"))),
        "latin": LATIN,
    }


def subset_face(src: str, wght: tuple[int, int], text: str) -> bytes:
    # Subset first (cheap on the big CJK fonts), then pin the variation axes.
    font = TTFont(cache_path(src), recalcTimestamp=False)
    opts = subset.Options()
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    sub = subset.Subsetter(opts)
    sub.populate(text=text)
    sub.subset(font)
    if "fvar" in font:
        axes: dict = {"wght": (wght[0], wght[1]) if wght[0] != wght[1] else wght[0]}
        if any(a.axisTag == "wdth" for a in font["fvar"].axes):
            axes["wdth"] = 100
        font = instancer.instantiateVariableFont(font, axes)
    buf = BytesIO()
    font.flavor = "woff2"
    font.save(buf)
    return buf.getvalue()


def run() -> None:
    texts = content_text()
    out = APP_PUBLIC / f"v{CONTENT_VERSION}" / "fonts"
    out.mkdir(parents=True, exist_ok=True)
    css = []
    total = 0
    for name, src, family, wght, key in FACES:
        data = subset_face(src, wght, texts[key])
        (out / f"{name}.woff2").write_bytes(data)
        total += len(data)
        weight = f"{wght[0]} {wght[1]}" if wght[0] != wght[1] else str(wght[0])
        css.append(
            f"@font-face {{ font-family: '{family}'; font-style: normal; font-weight: {weight}; "
            f"font-display: swap; src: url('./{name}.woff2') format('woff2'); }}"
        )
        print(f"  {name}: {len(data) / 1024:.0f} KB ({len(texts[key])} chars)")
    (out / "OFL.txt").write_bytes(cache_path("noto-ofl").read_bytes())  # OFL requires shipping the licence
    (out / "fonts.css").write_text("\n".join(css) + "\n", encoding="utf-8", newline="\n")
    print(f"  total {total / 1024:.0f} KB of {BUDGET / 1024:.0f} KB budget")
    if total > BUDGET:
        raise SystemExit("fonts: over the 1.5 MB budget")
