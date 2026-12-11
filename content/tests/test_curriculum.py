"""Curriculum rules (SPEC §4.2, §15.2). Skipped until the pipeline has produced cache/build."""

import pytest

from pipeline import jsonio
from pipeline.paths import BUILD
from pipeline.sentences import parse_line

pytestmark = pytest.mark.skipif(not (BUILD / "sentences.json").exists(), reason="run the pipeline first")


def test_parse_line_handles_homograph_tokens_and_alternatives():
    toks, en, alts = parse_line("他 还|hai2 在 家 。 | He's still at home. | 他 在 家 还")
    assert toks == ["他", "还|hai2", "在", "家", "。"]
    assert en == "He's still at home."
    assert alts == [["他", "在", "家", "还"]]


def test_every_hsk1_word_in_exactly_one_lesson():
    words = [w for w in jsonio.load(BUILD / "words.planned.json") if w["hsk3"] == 1]
    lessons = [x for x in jsonio.load(BUILD / "lessons.json") if x["stage"] == 1]
    placed = [wid for x in lessons for wid in x["wordIds"]]
    assert len(placed) == len(set(placed)) == len(words) == 511
    assert len(lessons) == 63


def test_no_sentence_uses_a_word_before_its_lesson():
    lessons = {x["id"]: x["index"] for x in jsonio.load(BUILD / "lessons.json")}
    for s in jsonio.load(BUILD / "sentences.json"):
        assert s["minLessonIndex"] <= lessons[s["lessonId"]], s


def test_at_most_one_grammar_point_per_lesson_and_five_sentences():
    for x in jsonio.load(BUILD / "lessons.json"):
        if x["stage"] == 1:
            assert len(x["sentenceIds"]) >= 5
            assert isinstance(x.get("grammarId"), (str, type(None)))
