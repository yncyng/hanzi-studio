# Hanzi Studio — Roadmap

Companion to [`SPEC.md`](./SPEC.md). Section references like "§7" point to SPEC sections.

Every milestone is small enough to review in one sitting and ends with a **Done when** check that anyone can run. Milestones are built in order unless a note says otherwise.

**Legend**
- **Needs from you:** an action only you can take, such as an approval, a manual check on your PC, or a review.
- **Verify:** the command or check that proves the milestone is done.
- 🎓 marks a milestone after which you can start, or keep, studying for real.

---

## Timeline at a glance

```
Build:   M0 ─ M1 ─ M2 ─ M3 ─ M4 ─ M5 ─ M6 ─ M7 🎓 ─ M8 🎓 ─ M9 ─ M10 ─ M11 ─ M12 ─ M13 ─ M14 ─ M15* ─ M16 = v1.0
Study:                                         └── HSK 1 (≈63 lessons) ──────────────┘└── HSK 2 (≈94 lessons) ──┘
```

- **Start studying at the end of M8.** That is the minimum studyable product: lessons, the 3 word cards, writing and audio for HSK 1.
- The event log records everything from your first real review, and every later milestone adds features without losing history (§16.2).
- HSK 1 takes about 2 months at 1 lesson a day, which gives the runway to build M9–M14 while you study. **M14 (HSK 2 content) must ship before you reach HSK 1 lesson ~55.**
- *M15 (Zhuyin) is optional and starts after you finish HSK 1.

---

## v1 — HSK 1–2, single user, local

### M0 — Repository foundation
- Vite + React 19 + TypeScript (strict) app in `app/`, with Tailwind v4 and React Router. `npm run preview` serves on **port 5317 with `--strictPort`**.
- ESLint, Prettier, Vitest and Playwright (Chromium) are configured. GitHub Actions CI runs typecheck, lint, unit tests and the build.
- Python `content/pipeline` package with uv, ruff and pytest, plus the CI job.
- `CLAUDE.md` (working agreements, commands, the layering rules from §5.3), a skeleton `LICENSES.md` and an app code licence (MIT suggested).
- **Needs from you:**
  - Install the Claude GitHub App on `hanzi-studio` so pushes work.
  - Confirm that the GitHub token posted in chat has been revoked.
  - Choose the app code licence.
- **Done when:**
  - CI is green on `main`.
  - `npm run preview` shows an app shell at `http://localhost:5317`, and a second instance fails instead of moving to another port.

### M1 — Design system
- `design/tokens.css` with every token from §17.1, the type scale (§17.2), and spacing, radii, borders and motion (§17.3).
- Components from §17.4 in their first form, plus a dev-only `/dev/styleguide` route.
- A token **contrast test** in CI that checks every allowed text/background pair for WCAG AA.
- Temporary full Noto fonts. They are subset in M3.
- Sidebar layout with empty routes for Today, Path, Practice, Library, Stats and Settings.
- **Needs from you:** review the styleguide screenshots and approve the look, or ask for changes.
- **Verify:** the contrast test passes, and a Playwright screenshot of `/dev/styleguide` is attached to the PR.

### M2 — Content pipeline I: words and characters
- The `fetch` stage, with `sources.lock.json` holding the pinned URLs and sha256 hashes.
- The `normalize` and `enrich` stages for HSK 1–2: the ID registry, OpenCC traditional forms with the `tradDiffers` flag, CC-CEDICT Taiwan pronunciations, Make Me a Hanzi decomposition and etymology, zhuyin and frequency ranks.
- **Resolve R1:** source the HSK 3.0 handwriting and grammar lists and record them in the lock file.
- The `validate` stage for the word and character rules, plus `reports/coverage.md`.
- **Needs from you:** approve the network host `www.mdbg.net` (CC-CEDICT) when asked.
- **Done when:**
  - `uv run pipeline all` is deterministic: two runs produce byte-identical output.
  - The counts match §4.1, within the documented deduplication differences.
  - All 598 characters have stroke data.

### M3 — Authored curriculum: HSK 1
- `content/authored/lessons/hsk1.yaml`: about 63 lessons following the ordering rules in §4.2.
- `grammar/hsk1.yaml`, plus the HSK 1 entries of `tw_variants.yaml`.
- `sentences/hsk1/*.yaml`: at least 5 per lesson, with every new word in at least 2 sentences.
- Tatoeba candidates merged in where they pass the vocabulary check.
- The `plan`, `sentences`, `convert` (OpenCC with the round-trip check) and `fonts` (subsetting) stages.
- **Needs from you:**
  - Approve the Tatoeba download host.
  - Skim the lesson plan and a random sample of 30 sentences, and flag anything off.
- **Done when:**
  - The validator passes with zero unknown tokens and every word in exactly one lesson.
  - The OpenCC round-trip review report has been triaged.
  - The subset fonts come in under the 1.5 MB budget.

### M4 — Storage and event core
- Dexie schema (§6.3), with `events.append()` updating projections in one transaction and `rebuildProjections()`.
- UUIDv7 IDs, the device ID, and the study-day maths with the 04:00 boundary.
- `navigator.storage.persist()` with a status display, and the wrong-origin banner.
- Backup folder selection through the File System Access API, the daily `.json.gz` backup with its retention rule, and manual export and an import that merges by event ID.
- Content loader for `public/content/v{N}`.
- **Needs from you:** a manual check on your PC (R5): choose the folder, restart Edge and the PC, and confirm no prompt appears.
- **Done when:**
  - The property-based test shows incremental projections equal to a full rebuild.
  - The Playwright test "export → clear site data → import" produces identical state.
  - The R5 check passes.

### M5 — SRS engine
- ts-fsrs set up as in §7.1, the facet unlock rules (§7.2), the rating maps and override (§7.3), and queue ordering with sibling spacing (§7.4).
- The backlog throttle (§8.3) and the planner presets (§8.2).
- All of it pure `domain/` code with no UI.
- **Done when:** unit tests cover every row of §7.2 and §7.3, plus a simulated 60-day run (a scripted learner at about 88% accuracy). The run's daily review counts are written to a report and stay under 300 a day at 8 new words a day.

### M6 — Audio pipeline I
- The `audio` stage: import the audio-cmn syllables and the words that have a single reading (**resolve R2**).
- Kokoro generation for the remaining HSK 1 words and all HSK 1 sentences, with readings forced from our pinyin (**resolve R3**).
- Loudness normalisation and Opus encoding, the pack manifests, and the dev-only Audio QA page.
- In the app: `AudioButton`, pack download into the Cache API with progress, and the Web Speech fallback with its "TTS" badge.
- **Needs from you:**
  - Approve the network host `huggingface.co`.
  - Spend 10 minutes on the Audio QA page flagging bad clips.
- **Done when:**
  - Every HSK 1 word, sentence and syllable has CN audio.
  - Flagged clips are regenerated.
  - The HSK 1 pack works offline.

### M7 — Lesson flow and word cards
- The lesson flow (§9.1): EX-INTRO with record and compare, the grammar card, the quick check, and `lesson.complete` creating the cards.
- EX-MEANING, EX-READING with `PinyinInput` (all of §11.3) and EX-LISTEN with the sound-similarity distractors.
- The Session screen with keyboard control (§17.5), pause and resume, and the FeedbackBar.
- A minimal Today screen ("Start reviews", "Next lesson") and onboarding (§18.9).
- **Done when:** a Playwright test completes onboarding, lesson 1 and a review session; the pinyin acceptance unit suite is green; and you can do lessons 1–3 yourself.

### M8 — Writing 🎓
- `WritingPad` built on HanziWriter (§10): the 640 px 米字格 area, pen handling, and EX-TRACE and EX-WRITE grading.
- Writing cards for handwriting-list characters, stroke-order notes, the leniency setting, and the writing block in the planner.
- **Needs from you:** the R6 check: confirm that Edge reports `pointerType: 'pen'` with the Intuos and that press-and-hold doesn't open a context menu. Adjust the Wacom mapping if the strokes feel cramped.
- **Done when:**
  - A Playwright test writes 人 with synthetic pen events and gets 0 mistakes, then writes it with a wrong stroke and gets graded Hard or Again.
  - Your R6 check passes.
- 🎓 **Start real study here: HSK 1 lesson 1.**

### M9 — Sentence exercises
- EX-SENT-BANK (with `acceptedOrders`), EX-SENT-FILL and EX-SENT-TRANS (§9.4), plus the sentence block in the planner.
- Weak-item flagging from sentences, and the in-app "flag sentence" export.
- **Done when:** unit tests cover order acceptance and distractor choice, and an end-to-end test shows a wrong answer flagging its words as weak while their FSRS cards stay unchanged.

### M10 — Today, Path, active time and streak
- The full Today screen with the 5 plan blocks, their state and the progress ring.
- The Path screen (§18.2).
- The active-time tracker (§14), streak credit and the backlog banner.
- **Done when:** unit tests cover active time (idle, hidden tab, audio playing), streak credit, and the boundaries for 04:00 and time-zone changes.

### M11 — Tones and weak spots
- EX-TONE-SINGLE and EX-TONE-PAIR, ToneStat with the confusion keys, and the weak-word rules (§13).
- The weak-spots block, and the Practice screen with free writing, tone drills and sentence practice.
- **Done when:** a unit test shows ToneStat marking a pattern weak above a 25% error rate (at least 10 attempts), and an end-to-end test confirms weak-spots attempts never create review events.

### M12 — Library and Stats
- The Library: search by hanzi, pinyin, English and zhuyin; filters; the detail page with card states, history and actions.
- The Stats screen (§14), including the tone heatmap and the review forecast.
- **Done when:** search returns 妈 for `ma1`, `ma`, `mother` and `ㄇㄚ`, and a seeded 30-day history displays correctly in Stats.

### M13 — Taiwan layer
- The region setting and Taiwan mode presentation (§12.1), and the pronunciation display options (pinyin, pinyin + zhuyin, zhuyin).
- `pinyinTW` acceptance, Taiwan variant notes for terms and for 儿化 words, and the opt-in EX-TRAD-READ card.
- **BreezyVoice trial (R4):** a go or no-go decision against the 4 criteria in §12.3, recorded in `content/reports/breezyvoice.md`. If it passes, TW audio is generated for HSK 1 and the voice switch is added.
- **Needs from you:**
  - Blind-check 50 words and 20 sentences for the trial.
  - Approve the go or no-go.
- **Done when:** an end-to-end test switching Taiwan mode on and off shows identical card state, and the trial report is committed.

### M14 — HSK 2 content
- `lessons/hsk2.yaml` (about 94 lessons), the grammar points, sentences, Taiwan variants and audio, through the same validators as HSK 1.
- **Needs from you:** the same skim and sampling as M3, plus 10 minutes on the Audio QA page.
- **Deadline:** before you reach HSK 1 lesson ~55.
- **Done when:** the validator passes for HSK 1 and 2 together, and Path shows HSK 2 unlocked once HSK 1 is complete.

### M15 — Zhuyin & 大千 module (optional, after you finish HSK 1)
- EX-ZY-SYMBOL, EX-ZY-SPELL and EX-ZY-TYPE on an on-screen 大千 keyboard map (§12.4), plus per-symbol mastery tracking.
- **Done when:** all 37 symbols and the tone marks have drills, the keyboard map matches the standard 大千 layout (a unit test checks the key-to-symbol table), and the module reports completion at above 90% mastery.

### M16 — v1 hardening and release
- A **backup restore drill:** restore yesterday's backup into a fresh Edge profile and check that the state is identical.
- Performance against the budgets in §19, and axe accessibility checks on all routes.
- An offline install test, the Settings → Licences page, a final `LICENSES.md`, and an FSRS export format ready for the v2 optimiser.
- `README.md` with daily use instructions (open from the Start menu; run `npm run preview` only to update).
- **Needs from you:** run the restore drill on your PC.
- **Done when:** every v1 success criterion in §2 is checked off, and `v1.0.0` is tagged.

---

## v2 — HSK 3 and multi-user readiness

| Milestone | Scope | Done when |
|---|---|---|
| **v2-M1 HSK 3 content** | About 120 lessons, grammar, sentences, audio (CN, plus TW if adopted). The handwriting list extends to level 3. | Validator green for HSK 1–3; HSK 3 unlocks on the Path. |
| **v2-M2 Personal FSRS weights** | Export your review log and fit personal weights with the open-source FSRS optimiser. Store them with the fit date and compare predicted against actual retention. | The fitted weights' log loss on held-out reviews is lower than the defaults'. |
| **v2-M3 Dark "lacquer" theme** | Dark tokens: lacquer-black background, cream text, gold hairlines. The contrast test is extended. | Contrast test green in both themes. |
| **v2-M4 Backend schema** | Supabase project with the `events`, `settings` and `profiles` tables, row-level security by `user_id`, and migrations committed in the repository. | The row-level security test shows user A cannot read user B's events. |
| **v2-M5 Auth and sync** | Email magic-link sign-in. Event sync pushes and pulls by ID, idempotently. First sign-in uploads the local history, and projections are rebuilt on the client. | Two browsers making interleaved reviews converge to identical state; property test included. |
| **v2-M6 Laptop returns** | The laptop (Windows and Linux dual boot) joins through sync. Per-device setup checklist. | A review on the laptop shows up on the PC after sync. |
| **v2-M7 Pronunciation feedback** | Your recorded pitch contour drawn over the reference, computed in the browser with open-source code. Tone classification is attempted for single syllables and adopted only if it reaches ≥ 85% agreement with your own labels. | The pitch overlay ships; the tone classifier ships or is shelved based on its measured agreement. |
| **v2-M8 Hosting and multi-user hardening** | Static hosting plus Supabase, a decision on whether to host publicly, rate limits, and a privacy page. | Deployed; a new account can complete onboarding with no local data. |

---

## Standing rules for every milestone

1. A milestone lands as one or more PRs, each with a green CI run, and is never pushed directly to `main` after M0.
2. Every PR that touches `domain/` has unit tests, and every PR that changes the UI includes a screenshot.
3. No milestone may change or delete `events`. Schema changes only add tables or rebuild projections.
4. Every new content source is added to `sources.lock.json` and `LICENSES.md` in the same PR.
5. If a milestone reveals that something in SPEC.md is wrong, update SPEC.md in the same PR and call the change out in the PR description.
