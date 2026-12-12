# Hanzi Studio — Session handoff

Written 2026-12-12 at the end of an overnight autonomous run. `SPEC.md` and `ROADMAP.md` remain the source of truth; `RESEARCH.md` records the implementation choices.

**Where things stand:** M0–M13 are built and tested. M14 (HSK 2 content), M15 (optional zhuyin) and M16 (hardening/release) are left. The app is **studyable for HSK 1**: lessons, all four card types, writing, audio, sentences, tone drills, weak spots, Library, Stats and Taiwan mode.

---

## 0. Branches and merging (read first)

**Everything (M0–M13 and the review fixes) is merged to `main`** through [PR #1](https://github.com/yncyng/hanzi-studio/pull/1). Start new work on a branch from `main`; the old milestone branches are history.

- CI (`.github/workflows/ci.yml`) runs on `push` to `main` and on `pull_request`. It passed on PR #1, including the check that the pipeline output is identical on Linux.
- Everything CI runs was run locally and passes (re-run after the third round of review fixes): typecheck, lint, 128 Vitest tests, build, 14 Playwright e2e tests, ruff, 31 pytest tests, and `pipeline all` reproducing the committed content byte for byte.

## 1. Completed work

### M0 — foundation (`main`)
- `app/`: Vite 8, React 19, TS 6 strict, Tailwind 4, React Router 8, vite-plugin-pwa. Port **5317 with `--strictPort`** for dev and preview; a second instance fails.
- ESLint (with a domain-purity rule: no React, no Dexie, no `Date.now()` in `domain/`), Prettier, Vitest, Playwright.
- `content/`: the uv Python 3.12 package `pipeline`, with ruff and pytest.
- CI workflow, `CLAUDE.md`, `LICENSES.md`, `LICENSE` (MIT; **you still need to confirm the licence choice**), `README.md`, `RESEARCH.md`.

### M1 — design system
- `app/src/design/tokens.css`: §17.1 tokens as CSS variables, exposed to Tailwind via `@theme inline`; type scale; shape and motion tokens; reduced-motion handling; optional paper grain.
- Every §17.4 component is in `app/src/design/components/`. `WritingPad` is in `features/writing/`.
- Dev-only `/dev/styleguide` (enabled by `npm run dev` or `localStorage['hs.dev']='1'`).
- `tests/contrast.test.ts` checks AA on every allowed text/surface pair. Screenshots are in `app/screenshots/`.

### M2 — content pipeline I
- Stages `fetch → normalize → enrich → plan → sentences → convert → validate → fonts → emit` (`content/pipeline/*.py`).
- `sources.lock.json` pins every source by URL/commit and sha256. CC-CEDICT is a rolling file, so it is **vendored** (`content/vendor/cedict-2026-12-11.txt.gz`).
- Readings are chosen from the official HSK 3.0 pinyin (`ivankra/hsk30`). **9 homographs are split** (得 dé/de, 地 de/dì, 还 hái/huán, 干 gān/gàn, 长 cháng/zhǎng, …), giving **1,265 words** (SPEC §4.1 was updated). 5 malformed source readings are fixed in `content/authored/readings.yaml`.
- The append-only ID registry is `content/registry/ids.json`.
- Traditional forms use OpenCC s2tw, with `trad` overrides in `tw_variants.yaml` (干 gān → 乾).
- Taiwan readings come from authored `tw_variants.yaml` plus CC-CEDICT, for multi-character words only.
- The handwriting list (R1 resolved) has **297** HSK 1–2 characters.
- Reports: `content/reports/coverage.md` and `readings.md`.

### M3 — HSK 1 curriculum
- `content/authored/lessons/hsk1.yaml`: **63 lessons** covering all 511 HSK 1 words. The component-before-compound rule is checked on MMAH semantic/phonetic components.
- `grammar/hsk1.yaml`: **36 points**, each citing official outline rows.
- `sentences/hsk1/*.yaml`: **911 sentences**. Every sentence uses only words already taught, and every new word appears in ≥ 2 sentences within its lesson or the next 3. The tokens are the curated tiles.
- Traditional sentences use OpenCC s2twp, with a round-trip report (`reports/convert-review.md`, triaged).
- Subset fonts total **499 KB** against the 1.5 MB budget, with the OFL shipped.
- **Not done:** the Tatoeba top-up (optional; authored coverage already meets every rule).

### M4 — storage and event core
- `app/src/data/db.ts` (Dexie schema per §6.3) and `data/events.ts`. `EventStore.append()` writes events and touched projection rows in one transaction; `rebuild()` replays by (ts, id).
- Timestamps are **strictly increasing**, so append order equals replay order.
- UUIDv7 and the 04:00 study day are in `domain/ids.ts` and `domain/studyDay.ts`.
- Backup (`data/backup.ts`): gzip NDJSON export; import merges by event ID; daily folder backup via the File System Access API; retention keeps 30 days plus monthly firsts.
- Persistent-storage request, wrong-origin banner, and Settings → Data.
- Property tests: incremental equals rebuild, including SRS events, and imports are idempotent.

### M5 — SRS engine (`app/src/domain/srs/`)
- ts-fsrs v6, **FSRS-7 pinned**: retention 0.90, maximum interval 365, fuzz on (seeded, so replay is exact), steps 1m/10m, relearning 10m, `allowModelOverride:false`.
- Unlock rules, rating maps, one-shot override, mark-as-known with Easy, queue ordering (sibling gap 15, facet run ≤ 5, nothing buried), throttle and presets (`domain/planner/plan.ts`).
- **The 60-day simulation peaks at 242 reviews/day** (`content/reports/srs-simulation.md`).

### M7 + M8 — lessons, cards, writing
- Pinyin grading per §11.3 (`domain/grading/pinyin.ts`) and the EX-LISTEN distractors.
- Session screen (`features/session/`) with keyboard control, override and the learning-step wait.
- Lesson flow (`features/lesson/`): intro (stroke animation, components, example, record-compare), trace, grammar, quick check, sentences, then `lesson.complete` followed by the quick-check reviews in one batch.
- Onboarding with mark-as-known; Settings → Study.
- `WritingPad` on HanziWriter: 640 px rice grid, `touch-action:none`, context menu blocked, `pointerType` logged once. EX-WRITE and EX-TRACE.

### M6 — audio
- Stages `tts` (Kokoro, forced readings via per-syllable IPA with clause-level tone sandhi) and `audio` (audio-cmn plus ffmpeg trim, −16 LUFS, Opus 32 kbps mono, cached by content key).
- **3,855 clips (16.5 MB), none missing:**
  - 1,679 human syllables
  - 943 human words (R2 resolved)
  - 322 Kokoro words
  - 911 Kokoro sentences
- Packs: `hsk1-audio`, `hsk2-audio`, `syllables`; plus `syllables.json`.
- App: cache-first service-worker route, pack download in Settings → Audio, and the dev Audio QA page (`/dev/audio`) with flag export.
- `content/audio.index.json` and `audio.lock.json` are **committed**: `pipeline all` does not regenerate audio.

### M9 — sentences
- EX-SENT-BANK, EX-SENT-FILL and EX-SENT-TRANS (`features/sentences/`), the lesson sentence step, and the Sentences block (`/practice/sentences`).
- Wrong answers mark words weak and never touch FSRS.
- Flags (E key) and the export in Settings → Data.

### M10 — Today, Path, streak
- The active-time clock (`domain/progress/activity.ts`) and its tracker (`app/activity.ts`), saved as `activity.tick` events every 15 s.
- Streak credit (due cleared, or ≥ 30 min, or any review when nothing was due), the full Today screen with five block states, and Path.

### M11 — tones and weak spots
- EX-TONE-SINGLE and EX-TONE-PAIR. ToneStat keys `T3`, `T3>T2`, `P3-3`, fed by both drills and reading cards.
- Weak tones (> 25% errors, ≥ 10 attempts) and weak items per §13.1.
- The weak-spots block and the Practice screen (tone drills, weak spots, sentences, free writing).

### M12 — Library and Stats
- Search (`domain/library/search.ts`), filters, and a detail page with cards, suspend, history and flag.
- Stats: calendar, active minutes vs band, retention per facet, forecast, words vs target, tone heatmaps, weak items, overrides.

### M13 — Taiwan layer
- Region presentation, pinyinTW acceptance, TW notes and the trad-reading card, with an e2e test that switching region leaves card state identical.
- The **BreezyVoice trial is pending** (`content/reports/breezyvoice.md`).

## 2. Verification status

**Working (automated):**
- Unit tests (128): domain rules for §7.2, §7.3, §7.4, §8.3, §11.3, §13, §14, search, retention, IDs, and replay determinism.
- E2E (14, `app/e2e/`):
  - shell and routes; the styleguide
  - export → fresh profile → import
  - onboarding → lesson 1 (all characters traced with synthetic strokes) → a review session with override
  - writing 人: clean strokes grade Good; a wrong stroke grades Hard or Again
  - pen context menu blocked and `pointerType` logged
  - a sentence error marks words weak with FSRS untouched
  - weak spots create no review events
  - Practice screen
  - library search for 妈
  - a seeded 30-day history in Stats
  - an audio pack works offline
  - the Taiwan toggle

**Not verified / rough edges:**
- **Manual checks are still yours:** R5 (Edge remembers the backup folder after restarts), R6 (Intuos reports `pointerType: 'pen'`), and an Audio QA listening pass for Kokoro (R3). Kokoro is the voice for all sentences and every multi-reading word.
- Synthetic e2e strokes use mouse events. A real pen was never tested.
- Paused lessons and sessions keep their place only until the tab closes or reloads (in memory). A lesson paused during its sentence step restarts that step.
- If a save fails, a red banner stays up until dismissed. Reopening the lesson or card repeats the lost answer; reloading instead loses a paused lesson's place.
- The manual test pass is `LIVE_TESTING.md`; its bug log (section 4) should be read before M14 starts.
- Taiwan mode gaps against SPEC §12.1: sentence tiles stay simplified, and a Taiwan term (打车 → 叫車) shows only as a note, not first.
- The onboarding audio step is text only; packs are downloaded in Settings → Audio.
- The font CSS path is pinned to `/content/v1/` in `index.html` (a `shortcut:` comment marks it); move it to the loader when the content version bumps.
- Today's "Weak spots" and "Sentences" done-thresholds (10 and 8 attempts) are my choice; the spec gives none.
- New card types (listening, writing) appear in the queue after due reviews, not by retrievability, because new cards have none.
- `PracticeKind` gained `word-reading` and `word-listen` for weak-word drills. SPEC §6.3 does not list them yet: **update SPEC §6.3 in the M14 PR.**
- Prettier is not run in CI (lint, typecheck, tests and build are).

**Code review (2026-12-12):** findings 1–13 and 15 are fixed.
- Fixed behaviour worth knowing:
  - Saves run one at a time; failures show in a red banner above every screen.
  - Backups also run at lesson or session end, on the short-break screen, and when the study day changes.
  - Esc in a lesson keeps the place.
  - "I knew that" also undoes the weak-word mark and the tone mistakes.
  - "New words per day" pauses new lessons on Today. Words marked as known don't count, and Path still lets the learner run ahead.
  - The audio stage stops on any download error except 404, before it replaces the clips.
- **Still open, for M16 (finding 14):** `EventStore` copies the whole state on every save (≈ 35 ms with 4,092 cards; the §19 budget is 50 ms per card change), and a rebuild of 100k events would take ≈ 18 s against a 5 s budget.

## 3. Architecture and state snapshot

**Layering:**
- `app/src/domain/` is pure TS: content types, events/projection reducer, SRS, grading, planner, progress, remediation, library, pinyin.
- `app/src/data/` holds Dexie, the EventStore, backup, the content loader and the ctx builder.
- `app/src/features/*` holds the screens; `app/src/design/` the tokens and components; `app/src/audio/` the player, sources and packs.

**Event log (`events`, append-only):**
- `{id: uuidv7, ts, tzOffsetMin, deviceId, contentVersion, type, payload}`. Types are in `domain/events/types.ts`.
- Additions beyond §6.3: `review.payload.tones?` (reading-card per-syllable tones); `practice.attempt.payload.toneKey?` and `wordIds?`; kinds `word-reading` and `word-listen`.

**Projections (rebuildable):**
- `cards` (adds `lapseTimes?`)
- `dailyStats` (adds `pendingDue`, `practice`, `lessonsCompleted`, `retention`, `newWords`)
- `toneStats`, `weakItems` (adds `streak`, `lastTrigger`), `lessonProgress`, `settings`
- `lastReviews` (for override; holds the pre-review card and weak state, day and retention flag)
- Every event goes through `applyEvent` = `openDay` → handler (SRS handlers via ctx, or `applyBase`) → `closeEvent`.

**Settings keys (`settings.change`):**
- `onboarded`, `newPerDay`, `planPreset`, `region`, `pronDisplay`, `toneColors`
- `tradReading`, `writingLeniency`, `writingAllChars`
- `sentenceFlags`, `itemFlags`

**Content (`app/public/content/v1/`):**
- `manifest.json` (counts, sources, packs)
- `hsk1.json` and `hsk2.json` (`{words, characters, lessons, sentences, grammar}`; HSK 2 has words and characters but no lessons yet)
- `syllables.json`, `strokes/{codepoint-hex}.json`
- `fonts/` (`fonts.css`, 4 × woff2, `OFL.txt`)
- `audio/{cn,syllables,packs}/`

**Tokens** (`app/src/design/tokens.css`):
- lacquer 700 `#8B1E1E` / 800 `#6E1414` / 50 `#F7E9E4`
- paper 50 `#FBF7EE` / 100 `#F4ECDA` / 200 `#E9DDC3`
- gold 500 `#B08D4C` / 300 `#D6BE8A`
- ink 900 `#1F1A17` / 700 `#4A403A` / 500 `#6B6057`
- jade 600 `#2F6B4F`, umber 600 `#5A3E36`
- tones 1–5: `#B5341E`, `#7F5B17`, `#2F6B4F`, `#2E4A7D`, `#6B6057`
- Fonts: Noto Serif SC/TC (hanzi; serif-sc also carries Latin), Noto Sans SC, Noto Sans.

**Routes:**
- In the sidebar layout: `/`, `/path`, `/practice`, `/library`, `/library/:id`, `/stats`, `/settings`, and dev-only `/dev/styleguide` and `/dev/audio`.
- Full-screen: `/welcome`, `/lesson/:id`, `/session/:block` (`reviews` | `writing`), `/practice/sentences`, `/practice/weak`, `/practice/tones/:mode`, `/practice/write/:charId`.

**Pipeline commands** (on this PC, use the uv path from `CLAUDE.md`):
- `uv run pipeline all`: deterministic; does not touch audio.
- `uv sync --extra tts && uv run pipeline tts && uv run pipeline audio && uv run pipeline emit`: regenerates audio (Kokoro takes ~75 min on CPU; ffmpeg via `winget install Gyan.FFmpeg`). The audio stage refuses to run without the TTS index.

## 4. Exact pickup point

**Next: ROADMAP M14 — HSK 2 content** (deadline: before you reach HSK 1 lesson ~55). Files to create:
- `content/authored/lessons/hsk2.yaml`: ≈ 94 lessons covering all 754 HSK 2 words. Use `simp|pinyin` for homographs (得, 长, 倒, 头). Lesson indices continue globally after HSK 1.
- `content/authored/grammar/hsk2.yaml`: patterns from the 82 official level-2 rows (`content/cache/src/hsk30-grammar`, Level 2).
- `content/authored/sentences/hsk2/*.yaml`: ≥ 5 per lesson. The validator enforces known-words-only and coverage. Sentences may use HSK 1 words.
- HSK 2 entries in `tw_variants.yaml`.
- Then run `pipeline all`, `tts`, `audio` and `emit`.
- Path should unlock HSK 2 once HSK 1 is complete. It already shows lessons by stage in global order. Check the 'available' logic across the stage boundary.
- Also: add `word-reading`/`word-listen` to SPEC §6.3, and open a PR into `main`.

After that: M16 (restore drill, performance budgets, axe checks, the Settings → Licences page rendering `LICENSES.md`, an offline-install test, the README, an FSRS export for the v2 optimiser), and optionally M15 (zhuyin).

### Ready-to-paste prompt for the next session
```
Read HANDOFF.md, SPEC.md and ROADMAP.md in D:\Hanzi Studio\hanzi-studio. Work on branch
m14-hsk2-content, created from an up-to-date main. Execute ROADMAP M14: author
content/authored/lessons/hsk2.yaml (~94 lessons, all 754 HSK 2 words, component-first rule),
grammar/hsk2.yaml (from the 82 official level-2 rows), sentences/hsk2/*.yaml (>= 5 per lesson,
every new word in >= 2 sentences within 4 lessons, only known words), and HSK 2 tw_variants. Make
`uv run pipeline all` pass, then generate audio (tts → audio → emit), check Path unlocks HSK 2 after
HSK 1, add an e2e for that, update SPEC §6.3 with the word-reading/word-listen practice kinds,
run all checks (typecheck, lint, vitest, playwright, ruff, pytest, pipeline determinism), commit,
push and open a PR. Keep HANDOFF.md current.
```
