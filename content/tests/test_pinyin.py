import pytest

from pipeline.pinyin import is_valid, marked_to_numbered, normalize_numbered, sandhi_equal, to_zhuyin


@pytest.mark.parametrize(
    "numbered,zhuyin",
    [
        ("ni3 hao3", "ㄋㄧˇ ㄏㄠˇ"),
        ("zhi1 dao5", "ㄓ ˙ㄉㄠ"),
        ("xue2 sheng1", "ㄒㄩㄝˊ ㄕㄥ"),
        ("lü4", "ㄌㄩˋ"),
        ("ju2 zi5", "ㄐㄩˊ ˙ㄗ"),
        ("qu4", "ㄑㄩˋ"),
        ("yi1 dian3 r5", "ㄧ ㄉㄧㄢˇ ㄦ"),
        ("nar3", "ㄋㄚˇㄦ"),
        ("xiong2", "ㄒㄩㄥˊ"),
        ("yong4", "ㄩㄥˋ"),
        ("wen4", "ㄨㄣˋ"),
        ("dui4", "ㄉㄨㄟˋ"),
        ("liu2", "ㄌㄧㄡˊ"),
        ("jun1", "ㄐㄩㄣ"),
        ("er4", "ㄦˋ"),
        ("si4", "ㄙˋ"),
    ],
)
def test_zhuyin(numbered, zhuyin):
    assert to_zhuyin(numbered) == zhuyin


def test_validity():
    assert is_valid("ni3 hao3")
    assert not is_valid("ji3 qa1")
    assert not is_valid("zhv4")


def test_normalize_and_marks():
    assert normalize_numbered("Lu:3 nv3 ma0 de") == "lü3 nü3 ma5 de5"
    assert marked_to_numbered("nǐ hǎo") == "ni3 hao3"
    assert marked_to_numbered("lǜ shī") == "lü4 shi1"


def test_sandhi_equal():
    assert sandhi_equal("yi1 ding4", "yi2 ding4")
    assert sandhi_equal("bu4 shi4", "bu2 shi4")
    assert sandhi_equal("dong1 xi5", "dong1 xi1")
    assert not sandhi_equal("ma1", "ma3")
