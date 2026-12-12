"""Kokoro TTS for words without a single-reading human clip, and for sentences (SPEC §11.1, R3).

The reading is forced from our pinyin: we build the phoneme string ourselves with misaki's per-syllable
pinyin→IPA (no polyphone guessing), after applying spoken tone sandhi (一, 不, 3-3). Output WAVs are cached
in cache/tts/ under a key over (phonemes, voice, model); build/tts.json maps item IDs to them.
Needs `uv sync --extra tts`; the model and voice download once from huggingface.co.
"""

import hashlib
import re

from . import jsonio
from .paths import BUILD, CACHE, CONTENT

REPO = "hexgrad/Kokoro-82M"
VOICE = "zf_xiaobei"
SPEED = 0.9
PUNCT = {"，": ",", "、": ",", "。": ".", "？": "?", "！": "!", "：": ":", "；": ";", "…": "…", "“": "", "”": ""}


def split(py: str) -> tuple[str, int]:
    m = re.match(r"^([a-zü]+?)([1-5])$", py)
    if not m:
        raise ValueError(py)
    return m.group(1), int(m.group(2))


def sandhi(syls: list[tuple[str, int]], chars: str) -> list[tuple[str, int]]:
    """Spoken tones: 一 → yí before tone 4, yì before 1/2/3; 不 → bú before 4; 3-3 → 2-3 (right to left)."""
    out = list(syls)
    for i in range(len(out) - 1):
        base, tone = out[i]
        nxt = syls[i + 1][1]
        ch = chars[i] if i < len(chars) else ""
        prev = chars[i - 1] if i > 0 else ""
        after = chars[i + 1] if i + 1 < len(chars) else ""
        # 一 keeps yī when counting, in ordinals and dates (一二三, 第一, 一月, 一号).
        counting = prev == "第" or after in "零一二三四五六七八九十百千万月号日点"
        if ch == "一" and base == "yi" and tone == 1 and nxt != 5 and not counting:
            out[i] = (base, 2 if nxt == 4 else 4)
        elif ch == "不" and base == "bu" and tone == 4 and nxt == 4:
            out[i] = (base, 2)
    for i in range(len(out) - 2, -1, -1):
        if out[i][1] == 3 and syls[i + 1][1] == 3:
            out[i] = (out[i][0], 2)
    return out


def ipa(syls: list[tuple[str, int]]) -> str:
    from misaki.zh import ZHG2P

    parts: list[str] = []
    for base, tone in syls:
        if base == "r":  # erhua written as its own syllable (哪儿 na3 r5)
            parts.append("ɻ")
        else:
            parts.append(ZHG2P.py2ipa(f"{base.replace('ü', 'v')}{tone}"))
    return "".join(parts)


def word_phonemes(word: dict) -> str:
    return ipa(sandhi([split(s) for s in word["pinyin"].split()], word["simp"]))


def sentence_phonemes(sentence: dict) -> str:
    """Sandhi runs over each clause (between punctuation), since 3-3 and 一/不 changes cross word boundaries;
    words stay space-separated in the phoneme string."""
    text = sentence["simp"]
    syls = [x for x in sentence["pinyin"].split() if x not in PUNCT]
    out: list[str] = []
    clause: list[tuple[str, int, str, int]] = []  # (base, tone, char, word index)

    def flush() -> None:
        if not clause:
            return
        spoken = sandhi([(b, t) for b, t, _, _ in clause], "".join(c for _, _, c, _ in clause))
        words: dict[int, list[tuple[str, int]]] = {}
        for (_, _, _, wi), syl in zip(clause, spoken, strict=True):
            words.setdefault(wi, []).append(syl)
        out.append(" ".join(ipa(v) for v in words.values()))
        clause.clear()

    pos = k = 0
    for wi, tile in enumerate(sentence["tokens"]):
        while k < len(text) and text[k] in PUNCT:
            flush()
            out.append(PUNCT[text[k]])
            k += 1
        for j, ch in enumerate(tile):
            base, tone = split(syls[pos + j])
            clause.append((base, tone, ch, wi))
        pos += len(tile)
        k += len(tile)
    flush()
    out += [PUNCT[c] for c in text[k:] if c in PUNCT]
    return " ".join(x for x in out if x).replace(" ,", ",").replace(" .", ".").replace(" ?", "?").replace(" !", "!")


def run() -> None:
    try:
        import soundfile as sf
        import torch
        from kokoro import KPipeline
    except ImportError:
        print("  skipped: install the TTS extra with `uv sync --extra tts`")
        return
    words = jsonio.load(BUILD / "words.planned.json")
    sentences = jsonio.load(BUILD / "sentences.json")
    from .audio import single_reading_words

    hsk_files = set(jsonio.load(CONTENT / "vendor" / "audio-cmn-hsk.json"))
    single = single_reading_words(words)
    todo: dict[str, str] = {}
    for w in words:
        if not (w["id"] in single and f"cmn-{w['simp']}.mp3" in hsk_files):
            todo[w["id"]] = word_phonemes(w)
    for s in sentences:
        todo[s["id"]] = sentence_phonemes(s)

    out = CACHE / "tts"
    out.mkdir(parents=True, exist_ok=True)
    pipe = KPipeline(lang_code="z", repo_id=REPO)
    index: dict[str, str] = {}
    made = 0
    for item_id, ps in sorted(todo.items()):
        key = hashlib.sha256(f"{REPO}|{VOICE}|{SPEED}|{ps}".encode()).hexdigest()[:32] + ".wav"
        index[item_id] = key
        if (out / key).exists():
            continue
        torch.manual_seed(0)  # the vocoder's noise source: fixed so clips are reproducible
        chunks = [r.audio for r in pipe.generate_from_tokens(ps, voice=VOICE, speed=SPEED) if r.audio is not None]
        if not chunks:
            del index[item_id]
            continue
        sf.write(out / key, torch.cat(chunks).numpy(), 24000, subtype="PCM_16")
        made += 1
        if made % 100 == 0:
            print(f"  {made} clips…")
    jsonio.dump(BUILD / "tts.json", index)
    print(f"  {len(index)} TTS clips ({made} new) with voice {VOICE}")
