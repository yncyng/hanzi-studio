from pipeline import cli


def test_stages_registered():
    assert isinstance(cli.STAGES, dict)
