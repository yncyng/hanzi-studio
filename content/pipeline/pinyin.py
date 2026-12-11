"""Numbered pinyin helpers: normalisation, validity and zhuyin (SPEC §6.2, §11.3)."""

import re
import unicodedata

_MARKS = {
    "ā": ("a", 1), "á": ("a", 2), "ǎ": ("a", 3), "à": ("a", 4),
    "ē": ("e", 1), "é": ("e", 2), "ě": ("e", 3), "è": ("e", 4),
    "ī": ("i", 1), "í": ("i", 2), "ǐ": ("i", 3), "ì": ("i", 4),
    "ō": ("o", 1), "ó": ("o", 2), "ǒ": ("o", 3), "ò": ("o", 4),
    "ū": ("u", 1), "ú": ("u", 2), "ǔ": ("u", 3), "ù": ("u", 4),
    "ǖ": ("ü", 1), "ǘ": ("ü", 2), "ǚ": ("ü", 3), "ǜ": ("ü", 4),
    "ń": ("n", 2), "ň": ("n", 3), "ǹ": ("n", 4), "ḿ": ("m", 2),
}  # fmt: skip

INITIALS = ["zh", "ch", "sh", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "r", "z", "c", "s"]
ZY_INITIAL = {
    "b": "ㄅ", "p": "ㄆ", "m": "ㄇ", "f": "ㄈ", "d": "ㄉ", "t": "ㄊ", "n": "ㄋ", "l": "ㄌ",
    "g": "ㄍ", "k": "ㄎ", "h": "ㄏ", "j": "ㄐ", "q": "ㄑ", "x": "ㄒ",
    "zh": "ㄓ", "ch": "ㄔ", "sh": "ㄕ", "r": "ㄖ", "z": "ㄗ", "c": "ㄘ", "s": "ㄙ",
}  # fmt: skip
# Finals in their written form after an initial.
ZY_FINAL = {
    "a": "ㄚ", "o": "ㄛ", "e": "ㄜ", "ai": "ㄞ", "ei": "ㄟ", "ao": "ㄠ", "ou": "ㄡ",
    "an": "ㄢ", "en": "ㄣ", "ang": "ㄤ", "eng": "ㄥ", "ong": "ㄨㄥ", "er": "ㄦ",
    "i": "ㄧ", "ia": "ㄧㄚ", "ie": "ㄧㄝ", "iao": "ㄧㄠ", "iu": "ㄧㄡ", "ian": "ㄧㄢ",
    "in": "ㄧㄣ", "iang": "ㄧㄤ", "ing": "ㄧㄥ", "iong": "ㄩㄥ",
    "u": "ㄨ", "ua": "ㄨㄚ", "uo": "ㄨㄛ", "uai": "ㄨㄞ", "ui": "ㄨㄟ", "uan": "ㄨㄢ",
    "un": "ㄨㄣ", "uang": "ㄨㄤ", "ueng": "ㄨㄥ",
    "ü": "ㄩ", "üe": "ㄩㄝ", "üan": "ㄩㄢ", "ün": "ㄩㄣ",
}  # fmt: skip
# Syllables with no initial, as spelled with y/w.
ZY_ZERO = {
    "a": "ㄚ", "o": "ㄛ", "e": "ㄜ", "ai": "ㄞ", "ei": "ㄟ", "ao": "ㄠ", "ou": "ㄡ", "an": "ㄢ", "en": "ㄣ",
    "ang": "ㄤ", "eng": "ㄥ", "er": "ㄦ", "yi": "ㄧ", "ya": "ㄧㄚ", "yo": "ㄧㄛ", "ye": "ㄧㄝ", "yao": "ㄧㄠ",
    "you": "ㄧㄡ", "yan": "ㄧㄢ", "yin": "ㄧㄣ", "yang": "ㄧㄤ", "ying": "ㄧㄥ", "yong": "ㄩㄥ",
    "wu": "ㄨ", "wa": "ㄨㄚ", "wo": "ㄨㄛ", "wai": "ㄨㄞ", "wei": "ㄨㄟ", "wan": "ㄨㄢ", "wen": "ㄨㄣ",
    "wang": "ㄨㄤ", "weng": "ㄨㄥ", "yu": "ㄩ", "yue": "ㄩㄝ", "yuan": "ㄩㄢ", "yun": "ㄩㄣ",
    "m": "ㄇ", "n": "ㄋ", "ng": "ㄫ", "hm": "ㄏㄇ", "hng": "ㄏㄫ",
}  # fmt: skip
ZY_TONE = {1: "", 2: "ˊ", 3: "ˇ", 4: "ˋ"}
# Initials that take a bare "i" as their only final (zhi, chi, shi, ri, zi, ci, si).
_BUZZ = {"zh", "ch", "sh", "r", "z", "c", "s"}

_SYL = re.compile(r"^([a-zü]+?)([0-5])?$")


def marked_to_numbered(marked: str) -> str:
    """'nǐ hǎo' → 'ni3 hao3'; neutral syllables get 5. Expects space-separated syllables."""
    out = []
    for syl in unicodedata.normalize("NFC", marked).split():
        tone = 5
        base = ""
        for ch in syl:
            if ch.lower() in _MARKS:
                b, tone = _MARKS[ch.lower()]
                base += b.upper() if ch.isupper() else b
            else:
                base += ch
        out.append(f"{base}{tone}")
    return " ".join(out)


def normalize_numbered(s: str) -> str:
    """Canonical numbered form: lower-case, ü for v/u:, 5 for missing/0 tone, single spaces."""
    syls = []
    for raw in s.replace("·", " ").replace("'", " ").split():
        raw = raw.lower().replace("u:", "ü").replace("v", "ü")
        m = _SYL.match(raw)
        if not m:
            syls.append(raw)
            continue
        tone = m.group(2) if m.group(2) not in (None, "0") else "5"
        syls.append(f"{m.group(1)}{tone}")
    return " ".join(syls)


def split_syllable(syl: str) -> tuple[str, int]:
    m = _SYL.match(syl)
    if not m:
        raise ValueError(f"bad syllable {syl!r}")
    return m.group(1), int(m.group(2) or 5)


def _zhuyin_base(base: str) -> str | None:
    if base in ZY_ZERO:
        return ZY_ZERO[base]
    for ini in INITIALS:
        if base.startswith(ini):
            fin = base[len(ini) :]
            if ini in _BUZZ and fin == "i":
                return ZY_INITIAL[ini]
            if ini in ("j", "q", "x") and fin.startswith("u"):
                fin = "ü" + fin[1:]
            if ini in ("j", "q", "x") and not (fin.startswith("i") or fin.startswith("ü")):
                return None
            if fin in ZY_FINAL and fin != "er":
                return ZY_INITIAL[ini] + ZY_FINAL[fin]
            return None
    return None


def syllable_to_zhuyin(syl: str) -> str:
    """'hao3' → 'ㄏㄠˇ'; 'ma5' → '˙ㄇㄚ'; erhua 'nar3' → 'ㄋㄚˇㄦ'. Raises on invalid syllables."""
    base, tone = split_syllable(syl)
    if base == "r":  # erhua written as its own syllable: 哪儿 na3 r5
        return "ㄦ"
    zy = _zhuyin_base(base)
    er = ""
    if zy is None and base.endswith("r") and base != "er":
        zy = _zhuyin_base(base[:-1])
        er = "ㄦ"
    if zy is None:
        raise ValueError(f"invalid pinyin syllable {syl!r}")
    return ("˙" + zy + er) if tone == 5 else (zy + ZY_TONE[tone] + er)


def is_valid(numbered: str) -> bool:
    try:
        for s in numbered.split():
            syllable_to_zhuyin(s)
        return True
    except ValueError:
        return False


def to_zhuyin(numbered: str) -> str:
    return " ".join(syllable_to_zhuyin(s) for s in numbered.split())


def loose_key(numbered: str) -> str:
    """Key for matching readings across sources: lower-case, ü unified, neutral tone kept."""
    return normalize_numbered(numbered).replace(" ", "")


def sandhi_equal(a: str, b: str) -> bool:
    """True if two numbered readings differ only by 一/不 tone sandhi or by neutral-tone marking."""
    sa, sb = normalize_numbered(a).split(), normalize_numbered(b).split()
    if len(sa) != len(sb):
        return False
    for x, y in zip(sa, sb, strict=True):
        bx, tx = split_syllable(x)
        by, ty = split_syllable(y)
        if bx != by:
            return False
        if tx != ty and not (bx in ("yi", "bu") or 5 in (tx, ty)):
            return False
    return True
