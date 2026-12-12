from pipeline import registry


def test_ids_are_append_only_and_aliases_keep_history():
    reg = {"ids": {}, "aliases": {}, "next": {k: 1 for k in registry.PREFIX}}
    a = registry.word_id(reg, "爱心", "ai4 xin1")
    b = registry.word_id(reg, "爱", "ai4")
    assert (a, b) == ("w_000001", "w_000002")
    assert registry.word_id(reg, "爱心", "ai4 xin1") == a
    # A pinyin typo fix maps the new key to the existing ID.
    reg["aliases"]["w|爱心|ai4 xin5"] = "w|爱心|ai4 xin1"
    assert registry.word_id(reg, "爱心", "ai4 xin5") == a
    assert registry.char_id(reg, "爱") == "c_000001"
