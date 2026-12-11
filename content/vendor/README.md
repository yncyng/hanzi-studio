# Vendored sources

Sources that have no stable versioned URL are snapshotted here so the pipeline stays deterministic.

- `cedict-2026-12-11.txt.gz` — CC-CEDICT, MDBG export dated 2026-12-11T09:06:54Z (125,571 entries).
  Licence: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). © MDBG and CC-CEDICT contributors.
  Refresh by downloading https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz, renaming it
  with its header date, and updating `sources.lock.json` (`uv run pipeline fetch --repin cc-cedict`).

- `audio-cmn-hsk.json`, `audio-cmn-syllables.json` — file lists of hugolpz/audio-cmn at commit
  f759a0f18f27690742957619e1248ed91e9b3f2c (`64k/hsk`, `64k/syllabs`), so the audio stage knows which clips exist
  without listing the repository each run. Clips themselves are pinned per file in `content/audio.lock.json`.
