import urllib.error
import urllib.request

import pytest

from pipeline import audio


def failing(error):
    def urlopen(*_args, **_kwargs):
        raise error

    return urlopen


def test_only_404_counts_as_a_missing_clip(tmp_path, monkeypatch):
    monkeypatch.setattr(audio, "SRC", tmp_path)
    not_found = urllib.error.HTTPError("u", 404, "Not Found", None, None)
    monkeypatch.setattr(urllib.request, "urlopen", failing(not_found))
    assert audio.download("hsk/x.mp3", {}) is None
    for error in (
        urllib.error.HTTPError("u", 503, "Unavailable", None, None),
        urllib.error.URLError("offline"),
        TimeoutError(),
    ):
        monkeypatch.setattr(urllib.request, "urlopen", failing(error))
        with pytest.raises(type(error)):
            audio.download("hsk/x.mp3", {})


def test_a_network_error_leaves_the_existing_clips_alone(tmp_path, monkeypatch):
    clip = tmp_path / "public" / f"v{audio.CONTENT_VERSION}" / "audio" / "cn" / "w_1.ogg"
    clip.parent.mkdir(parents=True)
    clip.write_bytes(b"recording")
    (tmp_path / "words.planned.json").write_text("[]")
    (tmp_path / "sentences.json").write_text("[]")
    monkeypatch.setattr(audio, "APP_PUBLIC", tmp_path / "public")
    monkeypatch.setattr(audio, "BUILD", tmp_path)
    monkeypatch.setattr(audio, "SRC", tmp_path / "src")
    monkeypatch.setattr(audio, "AUDIO_INDEX", tmp_path / "index.json")
    monkeypatch.setattr(audio, "AUDIO_LOCK", tmp_path / "lock.json")
    monkeypatch.setattr(audio, "single_reading_words", lambda _words: set())
    monkeypatch.setattr(urllib.request, "urlopen", failing(urllib.error.URLError("offline")))
    with pytest.raises(urllib.error.URLError):
        audio.run()
    assert clip.read_bytes() == b"recording"
