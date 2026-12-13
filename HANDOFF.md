# Hanzi Studio — Session handoff

Written 2026-12-13, last updated the same day after v2-M3 (dark theme). `SPEC.md` and `ROADMAP.md` remain the source of truth; `RESEARCH.md` records the implementation choices, and `OVERNIGHT_REPORT.md` lists everything this run did.

**Where things stand:** v1 is built and merged (PRs #4–#7). **v2-M1 (HSK 3) is merged (PR #8). v2-M3 (dark theme) lands on `main` with PR #35** (PR #9 merged into the HSK 3 branch after that branch had already gone into `main`). HSK 1, 2 and 3 can be studied end to end, in a light or dark theme. v2-M2 waits for ~1,000 real reviews; v2-M4 waits for your Supabase setup (§4). `v1.0.0` is **not tagged**: the v2 word list was merged before the tag, so tag the commit before PR #7 (`b7a4193`) if you still want a v1 tag, after your restore drill (`LIVE_TESTING.md` G13).

---

## 0. Branches and merging (read first)

| Branch | Base | Contents | PR |
|---|---|---|---|
| `m14-hsk2-content` | `main` | HSK 2 content and audio | merged ([#4](https://github.com/yncyng/hanzi-studio/pull/4)) |
| `m15-zhuyin` | `main` | Zhuyin & 大千 module | merged ([#5](https://github.com/yncyng/hanzi-studio/pull/5)) |
| `m16-hardening` | `main` | Hardening, release checks, the v1 docs | merged ([#6](https://github.com/yncyng/hanzi-studio/pull/6)) |
| `v2-m1-hsk3-words` | `main` | v2-M1 part 1: HSK 3 words | merged ([#7](https://github.com/yncyng/hanzi-studio/pull/7)) |
| `v2-m1-hsk3-lessons` | `main` | v2-M1 part 2: HSK 3 lessons, grammar, sentences, audio | merged ([#8](https://github.com/yncyng/hanzi-studio/pull/8)) |
| `v2-m3-dark-theme` | `main` | v2-M3: dark "lacquer" theme, the full LIVE_TESTING pass, the M4 setup list | [#35](https://github.com/yncyng/hanzi-studio/pull/35), **merge this**; #9 merged into the wrong branch |

**GitHub organisation:** milestones "Version 1" and "Version 2", labels `v1` and `v2`, and one issue per ROADMAP milestone (#10–#34). Every PR is under its version. Open: #26 (M16: restore drill and the `v1.0.0` tag), #28 (v2-M2), #29 (v2-M3, closes with #35), #30–#34 (v2-M4 to M8). When you start a milestone, its issue is the place for notes; PRs should say "Closes #N".

- `gh` is installed now (`C:\Program Files\GitHub CLI\gh.exe`) and signed in.
- **Stacked PRs:** merge the lower one, then check the upper one's base says `main` before merging it.

- **CI** retries a failed e2e test once (`playwright.config.ts`); a retried pass shows as "flaky" in the log.
- Earlier work (M0–M13 and the review fixes) is on `main` through PRs [1](https://github.com/yncyng/hanzi-studio/pull/1), [2](https://github.com/yncyng/hanzi-studio/pull/2) and [3](https://github.com/yncyng/hanzi-studio/pull/3).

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

### M14 — HSK 2 content
- `lessons/hsk2.yaml`: **92 lessons** with all 754 words. `grammar/hsk2.yaml`: **50 points**. `sentences/hsk2/*.yaml`: 1,508 sentences in the app, grammar examples included.
- `authored/meanings.yaml` (new): learner glosses that **replace** the CC-CEDICT list where its first sense misleads (药 "leaf of the iris"). It covers HSK 1 words too.
- `tw_variants.yaml`: 55 words now have a Taiwan reading, and 49 a Taiwan term. 面, 周 and 表 have traditional overrides (麵, 週, 錶).
- The convert stage also checks that each word's own traditional form is in the sentence. That found 11 wrong conversions the round trip missed, 4 of them in HSK 1.
- Cards for homographs (长, 得, 还 …) show a cue: the meaning on reading cards, the pinyin on meaning cards.
- 1,508 new Kokoro clips; nothing is missing.

### M15 — zhuyin & 大千
- `domain/zhuyin/zhuyin.ts` (symbols, key map, mastery, planning) and `features/practice/ZhuyinDrills.tsx`. Route `/practice/zhuyin/:mode` (`symbol` | `spell` | `type`).
- It unlocks when every HSK 1 lesson is complete. A symbol is mastered at 10 right out of its last 10 (the spec says "above 90%"). Scores live in `toneStats` under keys like `Zㄅ`.

### M16 — hardening
- Saving a review copies rows instead of the whole state: about 5 ms with the full deck (was 35). Handlers must **replace** values inside a row, never change them in place; `tests/replay.test.ts` freezes the state to enforce that.
- A rebuild of 100k events takes 2.8 s (was 27 s): the weak-item rule scanned the whole deck on every failed review.
- `tests/perf.test.ts` and `e2e/release.spec.ts` check the §19 budgets, axe on every route, offline use and the restore drill.
- Tracing has a character card and audio. Taiwan mode has traditional tiles and puts the Taiwan term first.
- Settings → Licences renders `LICENSES.md`. Settings → Data exports the review log as CSV for the FSRS optimiser (`domain/srs/revlog.ts`).

### v2-M1 part 1 — HSK 3 words (branch `v2-m1-hsk3-words`)
- `STAGES = (1, 2, 3)` in `pipeline/paths.py` (was `STAGES_IN_V1`). 961 words, 899 characters in total, 300 handwriting characters. HSK 1–2 output is unchanged.
- Words without a lesson have no `lessonId`. `content.taughtWords` counts only taught words, for "words learned" totals.

### v2-M3 — dark "lacquer" theme (branch `v2-m3-dark-theme`)
- `tokens.css` redefines every §17.1 colour under `:root[data-theme='dark']`: warm lacquer black (#17110E, not pure black), rice-paper cream text (#F1E6D0), cinnabar accents (#D9654F), gilt hairlines (#86693B). Values and reasoning are in SPEC §17.1. They follow Chinese lacquerware (cinnabar on black, gold ornament) and common dark-UI practice (no pure black, lighter surfaces for elevation, softened accents).
- New token `--on-accent` for text on lacquer, jade and umber fills (cream in light, lacquer black in dark: dark accents are light, so text on them turns dark). It replaces the 7 uses of `text-paper-50`.
- **Settings → Study → Theme**: Light (default), Dark, Match the system. A `settings.change` event, so it will sync in v2-M5. `ThemeSync` in `AppData.tsx` sets `data-theme` on `<html>` and copies it to `localStorage['hs.theme']`, which an inline script in `index.html` applies before the data loads.
- `WritingPad` reads its colours from the tokens. Native checkboxes and sliders use `accent-color: var(--lacquer-700)` in both themes.
- `tests/contrast.test.ts`: every pair in both themes, gold fails AA as text in both, and the dark theme overrides every colour token. The axe sweep in `e2e/release.spec.ts` runs all 20 routes in both themes. Screenshots: `app/screenshots/dark-*.png`.
- `LIVE_TESTING.md` is now a full pre-M4 pass (sections A–P, sign-off).

### v2-M1 part 2 — HSK 3 lessons (branch `v2-m1-hsk3-lessons`)
- `content/authored/lessons/hsk3.yaml`: **118 lessons** (global 156–273) with all 961 words. The component rule pulled 木头, 土, 石头, 皮, 台, 母亲, 羊, 足够 and 曾经 early (标, 城, 破, 被, 始, 每, 群, 跳 and 增 need them).
- `grammar/hsk3.yaml`: **53 points** covering every level 3 row of the outline (131–211).
- `sentences/hsk3/l001-024 … l097-118.yaml`: **1,991 sentences** with the grammar examples, 15–18 per lesson. Every rule passes.
- `tw_variants.yaml`: 23 Taiwan readings (關係 guānxì, 消息 xiāoxí …), 12 Taiwan terms (冷氣, 網際網路, 身分證 …) and the traditional forms 隻, 鐘, 揹.
- `trad_overrides.yaml`: 47 HSK 3 sentences where s2twp swapped in a Taiwan IT term (裝置, 儲存, 檔案) or the wrong sense (物件, 支援, 髮). The review report is empty.
- App: the HSK 3 chapter text on Path, the audio pack name, an e2e for HSK 3 unlocking after HSK 2, and HSK 3 in `test_curriculum.py`. SPEC §4 has the lesson count.

## 2. Verification status

**Working (automated):**
- Checks on `v2-m3-dark-theme` (2026-12-13): ruff, format, 35 pytest, `pipeline all` reproduces the committed files, typecheck, lint, **176 unit tests** (137 + 39 dark contrast pairs), **26 e2e** (the axe sweep runs in both themes). First load 0.87 s, card change 22 ms.
- Found while checking: the light theme's gold hairline is 2.7:1 on cards, under the 3:1 WCAG asks for control borders (selects and inputs use it). It is the locked v1 value, so it is unchanged; the dark one is 3.4:1.
- The production build now takes about 80 s (copying 8,300 audio clips), so the e2e web server can be slow to start; CI allows 180 s.
- Checks on `v2-m1-hsk3-lessons` (2026-12-13): ruff, format, 35 pytest, `pipeline all` reproduces the committed files, typecheck, lint, 137 unit tests, 25 e2e. First load 0.87 s (budget 2 s; HSK 3 adds 1.4 MB of JSON), card change 16 ms (budget 50 ms).
- Unit tests (137): domain rules for §7.2, §7.3, §7.4, §8.3, §11.3, §13, §14, search, retention, IDs, and replay determinism.
- E2E (24, `app/e2e/`):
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
  - the Taiwan toggle, traditional tiles and the Taiwan term
  - HSK 2 unlocking after HSK 1, HSK 3 unlocking after HSK 2, and the homograph cue
  - the dark theme: axe on every route, and `data-theme` set from the setting
  - the zhuyin module: all three drills, completion, no review events
  - tracing audio, the review-log export, the Licences page
  - axe on 20 routes, offline use, the restore drill, the load and card-transition budgets

**Not verified / rough edges:**
- **Manual checks are still yours:** R5 (Edge remembers the backup folder after restarts), R6 (Intuos reports `pointerType: 'pen'`), and an Audio QA listening pass for Kokoro (R3). Kokoro is the voice for all sentences and every multi-reading word.
- Synthetic e2e strokes use mouse events. A real pen was never tested.
- Paused lessons and sessions keep their place only until the tab closes or reloads (in memory). A lesson paused during its sentence step restarts that step.
- If a save fails, a red banner stays up until dismissed. Reopening the lesson or card repeats the lost answer; reloading instead loses a paused lesson's place.
- The manual test pass is `LIVE_TESTING.md`; new steps are marked 🆕.
- Nobody has listened to the 1,508 HSK 2 clips or the 1,991 HSK 3 clips. Their lengths look normal, which is all a machine check can say.
- The HSK 2 and HSK 3 sentences, grammar notes and glosses were written and checked by Claude only. Skim the lesson plans and sample 30 sentences of each (`LIVE_TESTING.md` H7).
- The shell or Path e2e can time out once on a cold start while the preview server builds (seen once on CI and once locally; never on a rerun). CI retries once.
- The TW voice is still undecided (`content/reports/breezyvoice.md`), so Taiwan mode uses the CN voice.
- The onboarding audio step is text only; packs are downloaded in Settings → Audio.
- The font CSS path is pinned to `/content/v1/` in `index.html` (a `shortcut:` comment marks it); move it to the loader when the content version bumps.
- Today's "Weak spots" and "Sentences" done-thresholds (10 and 8 attempts) are my choice; the spec gives none.
- New card types (listening, writing) appear in the queue after due reviews, not by retrievability, because new cards have none.
- Prettier is not run in CI (lint, typecheck, tests and build are).

**Code review (2026-12-12):** findings 1–13 and 15 are fixed.
- Fixed behaviour worth knowing:
  - Saves run one at a time; failures show in a red banner above every screen.
  - Backups also run at lesson or session end, on the short-break screen, and when the study day changes.
  - Esc in a lesson keeps the place.
  - "I knew that" also undoes the weak-word mark and the tone mistakes.
  - "New words per day" pauses new lessons on Today. Words marked as known don't count, and Path still lets the learner run ahead.
  - The audio stage stops on any download error except 404, before it replaces the clips.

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
- `hsk1.json`, `hsk2.json` and `hsk3.json` (`{words, characters, lessons, sentences, grammar}`; a sentence has `tokensTrad` when a tile differs in traditional; HSK 3 has words and characters but no lessons yet)
- `syllables.json`, `strokes/{codepoint-hex}.json` (with `ARPHICPL.TXT`)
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
- In the sidebar layout: `/`, `/path`, `/practice`, `/library`, `/library/:id`, `/stats`, `/settings`, `/licences`, and dev-only `/dev/styleguide` and `/dev/audio`.
- Full-screen: `/welcome`, `/lesson/:id`, `/session/:block` (`reviews` | `writing`), `/practice/sentences`, `/practice/weak`, `/practice/tones/:mode`, `/practice/zhuyin/:mode`, `/practice/write/:charId`.

**Pipeline commands** (on this PC, use the uv path from `CLAUDE.md`):
- `uv run pipeline all`: deterministic; does not touch audio.
- `uv sync --extra tts && uv run pipeline tts && uv run pipeline audio && uv run pipeline emit`: regenerates audio (only new text is generated, at about 45 clips a minute on an idle CPU; ffmpeg via `winget install Gyan.FFmpeg`). The audio stage refuses to run without the TTS index.

**`shortcut:` markers left in the code:**
- `app/index.html`: the font CSS path is pinned to content v1. Move it to the content loader when the content version bumps.
- `domain/progress/activity.ts`: an interval that starts idle and gets input counts from its start (at most one extra 5 s tick).

## 4. Exact pickup point

**v2-M1 and v2-M3 are done in code.** PR #8 (HSK 3) is green; PR #9 (dark theme) is stacked on it.

**Yours, in this order:**
1. Merge PR #35 (after its CI is green). It lands the dark theme on `main`.
2. Do the full live-testing pass in `LIVE_TESTING.md`, including the sign-off. Write notes in its section 4, then ask Claude to fix them **before** M4.
3. Optional: `git tag v1.0.0 b7a4193` and `git push origin v1.0.0` for a v1 tag (main after M16). Do the restore drill (G13) first.
4. Confirm the app code licence (MIT).
5. Set up what v2-M4 needs (below).

**What is waiting on what:**
- **v2-M2 (personal FSRS weights)** needs about 1,000 real reviews in your log. The CSV export is ready.
- **v2-M4 (backend schema)** needs the setup below.

### Before v2-M4: what you need to set up
Nothing here needs code. Claude never needs your passwords: keep them in a password manager.

**Accounts and projects**
1. **Supabase account** at supabase.com (sign in with GitHub is fine). The free plan is enough for one user. Note that free projects **pause after about a week without use**; one click in the dashboard wakes them.
2. **One Supabase project**, for example `hanzi-studio`. Pick the region closest to you. Save the database password in your password manager. Two ways:
   - you create it in the dashboard and give Claude the **project URL** and **publishable (anon) key**; or
   - you tell Claude to create it through the Supabase connector already in this app. It asks you to confirm the cost first.
3. **Never share the `service_role` key or the database password** in chat or commit them. The app only ever uses the publishable key; row-level security is what keeps data private.

**Tools on this PC**
4. **Docker Desktop** (`winget install Docker.DockerDesktop`, uses WSL 2): runs a local Supabase so the row-level-security test (user A can't read user B's events) runs offline and in CI without touching your real project.
5. **Supabase CLI**: `npx supabase` works without installing; or `scoop install supabase`. Claude will use it for migrations.

**Decisions for M4 and M5**
6. **Which email** you'll sign in with (magic link, M5).
7. **Auth URL settings** (M5): in the dashboard, **Authentication → URL Configuration**, set the Site URL to `http://localhost:5317` and add it to the redirect URLs. Supabase's built-in email sends only a few sign-in emails per hour, which is fine for one person; a custom SMTP sender is an M8 question.
8. **Which browser profile is the real one.** The first sign-in uploads that profile's whole history (M5). Never sign in from the QA profiles (`hanzi-qa-edge*`). Export a backup of the real profile right before the first sign-in.
9. **Public or private hosting** is decided at M8, not now.

**Done already:** `gh` is installed and signed in, so Claude can open PRs and read CI.

**What worked for HSK 2 and 3 content:**
- Write the whole lesson plan first. The plan stage fails while any word is unplaced, so list the leftovers with a short script and place them before writing sentences.
- Watch the component rule (近 needs 斤; in HSK 3, 被 and 破 need 皮, 开始 needs 台, 每 needs 母亲).
- Write sentences in batches of about 24 lessons and validate after each. Homographs need `simp|pinyin` with the pinyin written without spaces (`起来|qi5lai5`, `精神|jing1shen2`); a bare word means its lowest-level reading. `一下` is written `一下儿`.
- Never put ": " in an English gloss: YAML reads the line as a mapping.
- Trial runs add sentence IDs to `registry/ids.json`. Before committing, restore that file from git and run `pipeline all` once.
- Read `reports/convert-review.md` and fix real errors in `trad_overrides.yaml`. For HSK 3 most were s2twp swapping in Taiwan IT terms.

### Ready-to-paste prompt for the next session
Fixes from your live test come first. Then, with the setup above done:
```
Read HANDOFF.md, SPEC.md, ROADMAP.md and LIVE_TESTING.md in D:\Hanzi Studio\hanzi-studio. Keep
Ponytail full active. First fix every open item in LIVE_TESTING.md section 4 on its own branch
and PR. Then start ROADMAP v2-M4 (backend schema) on a new branch from main: Supabase project
<URL>, publishable key in app/.env.local (never committed). Add migrations for events, settings
and profiles with row-level security by user_id, and a test proving user A cannot read user B's
events, run against a local Supabase in Docker and in CI. Run all checks, do a Ponytail review,
commit, push and open the PR. Keep HANDOFF.md, LIVE_TESTING.md and OVERNIGHT_REPORT.md current.
```

### v2 notes for later milestones
- **v2-M2 (personal weights)** needs about 1,000 real reviews. The CSV export is ready.
- **v2-M3 (dark theme):** done; colours chosen by Claude (SPEC §17.1). Change them freely after live testing (I8).
- **v2-M4 onwards** needs a Supabase project, which only you can approve creating.
