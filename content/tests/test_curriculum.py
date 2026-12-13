"""Curriculum rules (SPEC §4.2, §15.2). Skipped until the pipeline has produced cache/build."""

import pytest

from pipeline import jsonio
from pipeline.paths import BUILD
from pipeline.plan import word_index
from pipeline.sentences import parse_line

pytestmark = pytest.mark.skipif(not (BUILD / "sentences.json").exists(), reason="run the pipeline first")


def test_parse_line_handles_homograph_tokens_and_alternatives():
    toks, en, alts = parse_line("他 还|hai2 在 家 。 | He's still at home. | 他 在 家 还")
    assert toks == ["他", "还|hai2", "在", "家", "。"]
    assert en == "He's still at home."
    assert alts == [["他", "在", "家", "还"]]


@pytest.mark.parametrize(("stage", "n_words", "n_lessons"), [(1, 511, 63), (2, 754, 92), (3, 961, 118)])
def test_every_word_in_exactly_one_lesson(stage, n_words, n_lessons):
    words = [w for w in jsonio.load(BUILD / "words.planned.json") if w["hsk3"] == stage]
    lessons = [x for x in jsonio.load(BUILD / "lessons.json") if x["stage"] == stage]
    placed = [wid for x in lessons for wid in x["wordIds"]]
    assert len(placed) == len(set(placed)) == len(words) == n_words
    assert len(lessons) == n_lessons


def test_a_bare_word_means_its_lowest_level_reading():
    def word(simp, pinyin, level):
        return {"simp": simp, "pinyin": pinyin, "hsk3": level}

    le, liao, guo4, guo5 = word("了", "le5", 1), word("了", "liao3", 3), word("过", "guo4", 1), word("过", "guo5", 1)
    idx = word_index([liao, le, guo4, guo5])
    assert idx["了"] is le and idx["了|liao3"] is liao
    assert "过" not in idx  # two readings at one level stay ambiguous


def test_no_sentence_uses_a_word_before_its_lesson():
    lessons = {x["id"]: x["index"] for x in jsonio.load(BUILD / "lessons.json")}
    for s in jsonio.load(BUILD / "sentences.json"):
        assert s["minLessonIndex"] <= lessons[s["lessonId"]], s


def test_at_most_one_grammar_point_per_lesson_and_five_sentences():
    for x in jsonio.load(BUILD / "lessons.json"):
        assert len(x["sentenceIds"]) >= 5
        assert isinstance(x.get("grammarId"), (str, type(None)))
