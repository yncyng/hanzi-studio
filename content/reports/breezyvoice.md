# BreezyVoice trial (SPEC §12.3, ROADMAP M13, risk R4)

**Status: pending. No go/no-go decision has been made.** Until one is made, Taiwan mode keeps the CN voice, and Taiwan readings and terms are shown as text (as SPEC §12.3 requires on failure).

| # | Criterion | Finding so far | Result |
|---|---|---|---|
| 1 | The model-weight licence allows redistributing generated audio | `MediaTek-Research/BreezyVoice` on Hugging Face is tagged `license: apache-2.0` (checked 2026-12-12; last modified 2025-02-18). | Likely pass; needs a read of the full model card |
| 2 | The speaker is openly licensed and consented, or a built-in default | BreezyVoice is a zero-shot voice-cloning model: it needs a reference recording. A candidate is a Taiwan-Mandarin clip from Mozilla Common Voice `zh-TW` (CC0, contributors consent to public release). The clip and speaker are not chosen yet. | Open |
| 3 | ≥ 90% correct tones and readings on a blind check of 50 words and 20 sentences | Not run. Needs you to do the blind listening. | Open |
| 4 | Runs on CPU within ≤ 6 h for all of v1 | Not measured. Kokoro took about 75 min on this PC for 1,233 clips; BreezyVoice is larger. | Open |

## Next steps
1. Pick a CC0 Common Voice zh-TW reference clip, and record its ID and licence here.
2. Install BreezyVoice in a separate uv extra (`tts-tw`), generate the 50 + 20 blind set, and time it.
3. You blind-check the set. Then record go/no-go here and, if go, add a `tw` voice to the `tts` stage (`audio.tw` in the index).
