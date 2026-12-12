"""Stage 8: audio (SPEC §11.1, §15.1.8).

Priority per clip: audio-cmn human recordings (syllables; words with a single reading only), then Kokoro
(offline TTS, reading forced from our pinyin), else listed in reports/missing-audio.json (the app falls
back to Web Speech with a "TTS" badge). Every clip is trimmed, loudness-normalised to -16 LUFS and encoded
as Opus 32 kbps mono. Outputs are cached by a key over the source bytes and the processing settings, so
re-runs are idempotent and byte-identical.
"""

import glob
import gzip
import hashlib
import os
import re
import shutil
import subprocess
import threading
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from . import jsonio
from .fetch import cache_path
from .paths import APP_PUBLIC, BUILD, CACHE, CONTENT, CONTENT_VERSION, REPORTS
from .pinyin import loose_key

AUDIO_CMN = "https://raw.githubusercontent.com/hugolpz/audio-cmn/f759a0f18f27690742957619e1248ed91e9b3f2c/64k"
AUDIO_LOCK = CONTENT / "audio.lock.json"  # filename → sha256 of every downloaded source clip
# Committed, so `pipeline all` (and CI) can emit audio references without re-running TTS.
AUDIO_INDEX = CONTENT / "audio.index.json"
SRC = CACHE / "audio-src"
OUT_CACHE = CACHE / "audio-out"
FILTER = (
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,"
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,"
    "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000"
)
SETTINGS_KEY = f"v1|{FILTER}|opus32k-mono"


def ffmpeg() -> str:
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    root = os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\WinGet\Packages")
    found = glob.glob(root + r"\Gyan.FFmpeg*\*\bin\ffmpeg.exe")
    if found:
        return found[0]
    raise SystemExit("ffmpeg not found (winget install Gyan.FFmpeg)")


def download(name: str, lock: dict) -> bytes | None:
    """Fetch an audio-cmn clip once; verify it against audio.lock.json afterwards."""
    dest = SRC / name
    if not dest.exists():
        url = f"{AUDIO_CMN}/{urllib.parse.quote(name)}"
        try:
            with urllib.request.urlopen(
                urllib.request.Request(url, headers={"User-Agent": "hanzi-studio"}), timeout=60
            ) as r:
                data = r.read()
        except urllib.error.HTTPError as e:
            # Only a clip that doesn't exist is "missing"; anything else stops the stage before it replaces the audio folder.
            if e.code != 404:
                raise
            return None
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
    data = dest.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if name in lock and lock[name] != digest:
        raise SystemExit(f"audio-cmn {name}: sha256 changed")
    lock[name] = digest
    return data


_locks: dict[str, threading.Lock] = {}
_locks_guard = threading.Lock()


def encode(src: bytes, ext: str) -> bytes:
    key = hashlib.sha256(src + SETTINGS_KEY.encode()).hexdigest()
    # Two items can share a key (identical TTS phonemes): encode each key once, one thread at a time.
    with _locks_guard:
        lock = _locks.setdefault(key, threading.Lock())
    with lock:
        return _encode(src, ext, key)


def _encode(src: bytes, ext: str, key: str) -> bytes:
    cached = OUT_CACHE / f"{key}.ogg"
    if cached.exists():
        return cached.read_bytes()
    OUT_CACHE.mkdir(parents=True, exist_ok=True)
    tmp_in = OUT_CACHE / f"{key}.in.{ext}"
    tmp_out = OUT_CACHE / f"{key}.out.ogg"
    tmp_in.write_bytes(src)
    cmd = [
        ffmpeg(), "-v", "error", "-y", "-i", str(tmp_in), "-af", FILTER, "-ac", "1",
        "-c:a", "libopus", "-b:a", "32k", "-map_metadata", "-1",
        "-fflags", "+bitexact", "-flags:a", "+bitexact", "-serial_offset", "1", str(tmp_out),
    ]  # fmt: skip
    subprocess.run(cmd, check=True)
    tmp_in.unlink()
    os.replace(tmp_out, cached)
    return cached.read_bytes()


def single_reading_words(words: list[dict]) -> set[str]:
    """Words whose simplified form has exactly one reading across CC-CEDICT (surnames/proper nouns ignored)."""
    readings: dict[str, set[str]] = {}
    with gzip.open(cache_path("cc-cedict"), "rt", encoding="utf-8") as f:
        for line in f:
            m = re.match(r"^\S+ (\S+) \[([^\]]+)\]", line)
            if m and not m.group(2)[:1].isupper():
                readings.setdefault(m.group(1), set()).add(loose_key(m.group(2)))
    return {w["id"] for w in words if readings.get(w["simp"], {loose_key(w["pinyin"])}) == {loose_key(w["pinyin"])}}


def syllable_list() -> list[str]:
    names = jsonio.load(CONTENT / "vendor" / "audio-cmn-syllables.json")
    # Plain toned syllables only (the set also holds interjections such as _hm1).
    syls = (n.removeprefix("cmn-").removesuffix(".mp3") for n in names)
    return sorted(s for s in syls if re.fullmatch(r"[a-zü]+[1-5]", s))


def run() -> None:
    words = jsonio.load(BUILD / "words.planned.json")
    sentences = jsonio.load(BUILD / "sentences.json")
    lock = jsonio.load(AUDIO_LOCK) if AUDIO_LOCK.exists() else {}
    hsk_files = set(jsonio.load(CONTENT / "vendor" / "audio-cmn-hsk.json"))
    out = APP_PUBLIC / f"v{CONTENT_VERSION}" / "audio"
    single = single_reading_words(words)
    tts = jsonio.load(BUILD / "tts.json") if (BUILD / "tts.json").exists() else {}
    # Guard: without the TTS run, this stage would drop every committed Kokoro clip from the index.
    if (
        not tts
        and AUDIO_INDEX.exists()
        and any(v.get("source") == "kokoro" for v in jsonio.load(AUDIO_INDEX)["words"].values())
    ):
        raise SystemExit("run `uv sync --extra tts && uv run pipeline tts` first (Kokoro clips would be lost)")

    jobs: list[tuple[str, str, str]] = []  # (output path, source kind, source key)
    for syl in syllable_list():
        jobs.append((f"syllables/{syl}.ogg", "cmn", f"syllabs/cmn-{syl}.mp3"))
    word_src: dict[str, str] = {}
    for w in words:
        name = f"cmn-{w['simp']}.mp3"
        if w["id"] in single and name in hsk_files:
            jobs.append((f"cn/{w['id']}.ogg", "cmn", f"hsk/{name}"))
            word_src[w["id"]] = "audio-cmn"
        elif w["id"] in tts:
            jobs.append((f"cn/{w['id']}.ogg", "tts", tts[w["id"]]))
            word_src[w["id"]] = "kokoro"
    sent_src = {s["id"] for s in sentences if s["id"] in tts}
    for s in sentences:
        if s["id"] in sent_src:
            jobs.append((f"cn/{s['id']}.ogg", "tts", tts[s["id"]]))

    def work(job: tuple[str, str, str]) -> tuple[str, bytes | None]:
        path, kind, key = job
        if kind == "cmn":
            src = download(key, lock)
            return path, encode(src, "mp3") if src else None
        return path, encode((CACHE / "tts" / key).read_bytes(), "wav")

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(work, jobs))
    if out.exists():
        shutil.rmtree(out)
    produced = {}
    for path, data in results:
        if data is None:
            continue
        (out / path).parent.mkdir(parents=True, exist_ok=True)
        (out / path).write_bytes(data)
        produced[path] = len(data)
    jsonio.dump(AUDIO_LOCK, dict(sorted(lock.items())))

    missing_words = [w["id"] for w in words if f"cn/{w['id']}.ogg" not in produced]
    missing_sents = [s["id"] for s in sentences if f"cn/{s['id']}.ogg" not in produced]
    jsonio.dump(REPORTS / "missing-audio.json", {"words": missing_words, "sentences": missing_sents})
    audio_index = {
        "words": {
            w["id"]: {"cn": f"audio/cn/{w['id']}.ogg", "source": word_src[w["id"]]}
            for w in words
            if w["id"] in word_src and f"cn/{w['id']}.ogg" in produced
        },
        "sentences": {s["id"]: {"cn": f"audio/cn/{s['id']}.ogg"} for s in sentences if f"cn/{s['id']}.ogg" in produced},
        "syllables": sorted(
            p.removeprefix("syllables/").removesuffix(".ogg") for p in produced if p.startswith("syllables/")
        ),
    }
    jsonio.dump(AUDIO_INDEX, audio_index)
    print(
        f"  {len(produced)} clips ({sum(produced.values()) / 1e6:.1f} MB): {len(audio_index['syllables'])} syllables, "
        f"{len(audio_index['words'])} words ({sum(v == 'audio-cmn' for v in word_src.values())} human), "
        f"{len(audio_index['sentences'])} sentences; missing {len(missing_words)} words, {len(missing_sents)} sentences"
    )
