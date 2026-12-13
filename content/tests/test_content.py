"""Checks on the built content. Skipped until `uv run pipeline all` has produced cache/build."""

import pytest

from pipeline import jsonio
from pipeline.enrich import authored_meanings
from pipeline.normalize import load_overrides
from pipeline.paths import BUILD
from pipeline.pinyin import to_zhuyin
from pipeline.validate import check_words_and_chars

pytestmark = pytest.mark.skipif(not (BUILD / "words.json").exists(), reason="run the pipeline first")


@pytest.fixture(scope="module")
def built():
    return (
        jsonio.load(BUILD / "words.json"),
        jsonio.load(BUILD / "characters.json"),
        jsonio.load(BUILD / "strokes.json"),
    )


def test_snapshot_counts(built):
    words, chars, _ = built
    assert sum(w["hsk3"] == 1 for w in words) >= 506
    assert len(words) == 1265  # 1,256 source words + 9 homograph splits (reports/readings.md)
    assert len(chars) == 598
    assert sum(c["handwriting"] for c in chars) == 297


def test_validator_passes_and_catches_missing_strokes(built):
    words, chars, strokes = built
    assert check_words_and_chars(words, chars, strokes) == []
    broken = dict(strokes)
    broken.pop(chars[0]["char"])
    assert any("no stroke data" in e for e in check_words_and_chars(words, chars, broken))


def test_known_readings(built):
    words, _, _ = built
    by = {(w["simp"], w["pinyin"]) for w in words}
    for key in [
        ("看", "kan4"),
        ("着", "zhe5"),
        ("重", "zhong4"),
        ("行", "xing2"),
        ("得", "de5"),
        ("得", "de2"),
        ("吧", "ba5"),
    ]:
        assert key in by


def test_authored_glosses_replace_misleading_first_senses(built):
    words, _, _ = built
    assert authored_meanings(words)
    assert next(w for w in words if w["simp"] == "药")["meanings"] == ["medicine"]


def test_zhuyin_agrees_with_source_bopomofo():
    """Our derived zhuyin matches the source list's bopomofo for every normalized word."""
    norm = jsonio.load(BUILD / "words.normalized.json")
    mismatches = []
    overridden = load_overrides()  # authored because the source reading (and so its bopomofo) is malformed
    for w in norm:
        if w["simp"] in overridden:
            continue
        src = w["sourceZhuyin"].replace(" ", "").replace("ㄦ˙", "ㄦ")  # erhua ㄦ carries no tone dot
        ours = to_zhuyin(w["pinyin"]).replace(" ", "")
        # The source writes the neutral-tone dot after the syllable; we write it first (standard).
        if sorted(src) != sorted(ours):
            mismatches.append((w["simp"], w["pinyin"], src, ours))
    assert mismatches == []
