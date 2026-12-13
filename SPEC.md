# Hanzi Studio — Design & Technical Specification

Status: **Locked v1 spec** · Last decided: 2026-12-11 · Companion: [`ROADMAP.md`](./ROADMAP.md)

This document records every decision made during planning. Anything not written here is not decided; raise it before building it.

---

## 0. Contents

1. Product summary
2. Scope, non-goals and success criteria
3. Learner, device and environment
4. Curriculum model
5. Architecture
6. Data model
7. SRS engine (FSRS)
8. Daily session planner
9. Exercise catalog
10. Character writing
11. Pronunciation, tones and audio
12. Taiwan layer (Taiwan mode, variants, zhuyin)
13. Remediation (weak words, weak tones)
14. Progress tracking (streak, active time, stats)
15. Content pipeline
16. Persistence, backup and recovery
17. UI/UX design system
18. Screens
19. Testing strategy
20. v2 migration path
21. Licensing
22. Risks and open items (to verify, not to decide)
23. Glossary

---

## 1. Product summary

A personal, offline-first web app for learning Mandarin from zero to HSK 3.0 level 3. It teaches four pillars in every lesson: **character writing**, **pronunciation and tones**, **meaning and vocabulary**, and **sentence usage**. It uses FSRS spaced repetition with automatic grading wherever possible, and tracks weak characters and weak tones.

- **v1:** HSK 1–2, about 6 months of study at 1–2 h/day.
- **v2:** adds HSK 3, accounts and sync.

The app is **global-first**: simplified characters, mainland readings and mainland vocabulary are primary. A **Taiwan mode** puts traditional characters, Taiwan readings, Taiwan words and a Taiwan voice first. It exists because the learner regularly travels to and converses in Taiwan.

Aesthetic: a premium Chinese editorial look in deep lacquer red, rice-paper cream and brushed gold. It should feel clean and tactile, never kitschy.

## 2. Scope, non-goals and success criteria

### In scope (v1)
- HSK 3.0 levels 1–2: 1,256 words and 598 characters (deduplicated counts from the source list; see §4).
- Every pillar and exercise in §9, the Taiwan layer in §12, and the zhuyin module (an optional v1 milestone).
- A single user on a single Windows PC. Edge is the dedicated study browser, and the app is installed as a PWA.
- Local persistence, daily automatic backups, and manual export and import.

### Non-goals (v1)
- Accounts, a cloud database, multi-device sync or public hosting. These are v2.
- Graded speech recognition. v1 offers record-and-compare only.
- Mobile or narrow layouts. The minimum viewport is 1280 px wide.
- Writing traditional characters. Traditional is recognition-only.
- Firefox or Safari support. The app targets Chromium: Edge.
- Paid services of any kind, and any shipped asset that is not openly licensed.

### Success criteria for v1
1. You can study HSK 1–2 end to end with no manual data entry.
2. The daily plan fits in 75–105 active minutes at the default settings.
3. Measured retention on review cards is ≥ 85%. The target is 90%.
4. No progress is ever lost: a backup restore drill passes (see ROADMAP M16).
5. Every shipped asset is listed in `LICENSES.md` with its licence and attribution.

## 3. Learner, device and environment

| Item | Decision |
|---|---|
| Learner | A complete beginner. The interface language is English. |
| Main script | **Simplified**. You read and write it. |
| Secondary script | **Traditional**. Shown as information, with an optional reading card (§7.2). |
| Machine | One Windows PC. The laptop is out of scope for v1. |
| Browser | **Microsoft Edge**, used only for study. Firefox stays your personal browser. |
| Pen | Wacom Intuos Small, a pen tablet without a screen. Active area ≈ 152 × 95 mm. |
| App origin | `http://localhost:5317`, fixed (see §16.1 for why). |
| Install | The app is installed from Edge and opened from the Start menu. It works offline once installed. |

**One-time setup checklist** (also shown in Settings → Setup):
1. Wacom Tablet Properties → Mapping → turn on **Use Windows Ink**, so the browser sees the input as a pen.
2. Optional: map the tablet to a screen region around the writing area so strokes come out larger.
3. Edge → Settings → Privacy: leave **Clear browsing data on close** turned off.
4. Grant persistent storage when the app asks.
5. Choose the backup folder when the app asks. Choose **Allow on every visit**.

## 4. Curriculum model

### 4.1 Backbone
- **HSK 3.0** (the 2021 standard) is the backbone. Each word also records its HSK 2.0 level, for reference.
- Source list: `drkameleon/complete-hsk-vocabulary` (MIT). The deduplicated counts below are verified:

| Level | New words | Words so far | Characters so far | Ships in |
|---|---|---|---|---|
| HSK 1 | 506 | 506 | 300 | v1 |
| HSK 2 | 750 | 1,256 | 598 | v1 |
| HSK 3 | 953 | 2,209 | 899 | v2 |

The official totals are 500, 772 and 973 words. The small differences come from deduplicating variant forms. The pipeline reports both counts.

*Updated in M2:* nine source entries carry two official HSK 1–2 readings (homographs such as 得 dé / de, 地 de / dì, 还 hái / huán). Each reading becomes its own word, so v1 emits **1,265 words** (`content/reports/readings.md`).

*Updated in v2-M1:* HSK 3 has 961 words after splitting: 953 from the source, plus 8 readings that are official at level 3 (行 háng, 重 chóng). In authored files, a bare word means the reading at its lowest level. The words are in the app before their lessons; totals such as "words learned" count only words that a lesson teaches.

- **TOCFL** (Taiwan's test) is not used, because its word list is not openly licensed.

### 4.2 Structure

```
Stage (HSK 1, 2, 3) → Lesson (~8 words) → Items (words, characters, 1 grammar point, sentences)
```

- **About 8 words per lesson.** HSK 1 has 63 lessons, HSK 2 has 92 and HSK 3 has 118 (v2-M1).
- The lessons are strictly sequential, but you can run ahead of the 1-lesson-a-day pace as long as the backlog rule (§8.3) allows.
- **Ordering rules**, which the lesson validator checks:
  1. Components before compounds: a character's components are taught before the character, where they are themselves HSK characters (口 before 吃).
  2. Frequent words first, grouped by theme.
  3. At most one grammar point per lesson, taken from the HSK 3.0 grammar list for that level.
  4. Every word appears in exactly one lesson.
  5. No sentence uses a word before the lesson that introduces it.
- The "mark these as known" bulk action marks a lesson's words, or a selection of them, as known. Their cards are created with an initial "Easy" review.

### 4.3 Handwriting subset
HSK 3.0 publishes a separate handwriting character list, about 300 characters across levels 1–3 (verified in M2: exactly 300, of which **297** are HSK 1–2 characters; source `ivankra/hsk30`, column `WritingLevel = 1`). **Only characters on this list get a write-from-memory card.** Every other character gets stroke-order animation and guided tracing when it is introduced. A setting can turn on writing cards for all characters. The exact list is verified in ROADMAP M2.

## 5. Architecture

### 5.1 Stack

| Concern | Choice | Why |
|---|---|---|
| Build and dev server | **Vite** | Static app with no server. Next.js server-side rendering would be dead weight. |
| UI | **React 19 + TypeScript (strict)** | |
| Styling | **Tailwind CSS v4**, with design tokens as CSS variables | The tokens are defined in §17. |
| Routing | **React Router** | |
| State | React state; session and lesson positions are kept in memory | Persistent state lives in Dexie, not in a store. |
| Persistence | **Dexie 4** over IndexedDB | Its tables map one-to-one onto v2 Postgres tables. |
| PWA | **vite-plugin-pwa** (Workbox) | Offline use, install, and caching the audio packs. |
| SRS | **ts-fsrs** (MIT) | |
| Writing | **hanzi-writer** (MIT) with **hanzi-writer-data** (Arphic PL) | |
| Pinyin utilities | Own code in `domain/pinyin/` | Conversion and tone-mark rendering only. The content data is the source of truth for readings. |
| Unit tests | **Vitest** | |
| End-to-end tests | **Playwright** (Chromium) | |
| Content pipeline | **Python 3.12 + uv**: jieba, OpenCC, fontTools (pyftsubset), Kokoro, ffmpeg | |
| Lint and format | ESLint, Prettier, ruff | |
| CI | GitHub Actions: typecheck, test, content validation, build | |

### 5.2 Repository layout

```
hanzi-studio/
  SPEC.md  ROADMAP.md  LICENSES.md  CLAUDE.md  README.md
  app/                      # Vite + React app
    src/
      app/                  # routes, layout, providers
      design/               # tokens.css, components (Button, HanziDisplay, Pinyin, ...)
      features/
        today/ path/ session/ lesson/ practice/ library/ stats/ settings/ zhuyin/
      domain/               # pure TypeScript, no React: srs/, grading/, pinyin/, planner/, remediation/
      data/                 # dexie db, events, projections, content loader, backup
      audio/  writing/      # player, recorder; HanziWriter wrapper and pen handling
    public/content/v{N}/    # generated content bundles (committed)
    tests/ e2e/
  content/
    sources.lock.json       # pinned upstream URLs, versions, sha256
    authored/               # hand-authored, CC0: lessons/, sentences/, grammar/, tw_variants.yaml, notes/
    registry/ids.json       # append-only stable ID registry
    pipeline/               # Python package: fetch, normalize, enrich, plan, convert, validate, audio, fonts, emit
    reports/                # validation and coverage reports (committed)
  .github/workflows/ci.yml
```

Large binary assets (audio, fonts) are generated into `app/public/content/v{N}/` and committed with Git LFS if a pack exceeds 50 MB. Otherwise they are committed plainly.

### 5.3 Layering rules
- `domain/` is pure and deterministic: given the same events and content, it produces the same state. It never reads the clock; a time is always passed in. This is what makes replay, tests and v2 sync safe.
- UI code never writes to Dexie directly. Every change goes through `data/events.append()`, which writes the event and updates the projections in a single transaction.

## 6. Data model

### 6.1 Identity
- **Content IDs are stable and come from the registry, never from content.** `content/registry/ids.json` maps a natural key such as `w|爱心|ai4 xin1` to an ID such as `w_000123`. Entries are append-only. If a typo fix changes a word's pinyin, the new key is mapped to the *existing* ID, so review history is never orphaned.
- ID prefixes: `w_` word, `c_` character, `s_` sentence, `g_` grammar point, `l_` lesson, `y_` syllable.
- **User-data IDs** are UUIDv7, which sorts by time and is safe for v2 merging.

### 6.2 Content (static JSON, read-only, versioned)

```ts
type ContentManifest = {
  version: number;              // bumps on every content release
  generatedAt: string;
  counts: Record<string, number>;
  sources: SourceRef[];         // name, version, licence, sha256
  packs: { id: 'hsk1-audio' | 'hsk2-audio' | ...; bytes: number; files: number }[];
};

type Word = {
  id: string;                   // w_000123
  simp: string;                 // 爱心
  trad: string;                 // 愛心 (Taiwan-standard forms via OpenCC s2tw)
  pinyin: string;               // numbered, space-separated per syllable: "ai4 xin1"
  pinyinTW?: string;            // only where the Taiwan reading differs: 星期 "xing1 qi2"
  zhuyin: string;               // derived from pinyin
  zhuyinTW?: string;
  meanings: string[];           // English
  pos: string[];
  classifiers: string[];        // simplified
  hsk3: 1 | 2 | 3;
  hsk2?: 1 | 2 | 3 | 4 | 5 | 6;
  freqRank?: number;
  lessonId: string;
  charIds: string[];
  twVariant?: { simp: string; trad: string; pinyin: string; note?: string }; // 出租车 → 计程车 / 計程車
  audio: { cn: string; tw?: string; source: AudioSource };
  sandhiNote?: string;          // "spoken ní hǎo"
  tradDiffers: boolean;         // traditional form visibly differs → eligible for the trad-reading card
};

type Character = {
  id: string; char: string; trad: string;
  strokeCount: number;
  radical: string;
  decomposition: string;        // IDS string, e.g. "⿰口乞"
  components: string[];         // character IDs, where taught
  etymology?: { type: 'pictographic' | 'ideographic' | 'pictophonetic'; hint?: string; semantic?: string; phonetic?: string };
  handwriting: boolean;         // on the HSK 3.0 handwriting list → gets a writing card
  firstLessonId: string;
  strokeOrderNote?: string;     // where Taiwan MOE stroke order differs
};

type Syllable = { id: string; pinyin: string; tone: 1 | 2 | 3 | 4 | 5; zhuyin: string; audio: string };

type Sentence = {
  id: string;
  simp: string; trad: string;   // trad generated with OpenCC, then reviewed
  pinyin: string; en: string;
  tokens: string[];             // word-bank tiles (curated segmentation)
  acceptedOrders?: string[][];  // other valid tile orders
  wordIds: string[];
  minLessonIndex: number;       // first lesson after which every word is known
  grammarId?: string;
  source: 'authored' | 'tatoeba';
  sourceRef?: string;           // Tatoeba sentence ID and author, for attribution
  audio: { cn: string; tw?: string };
};

type GrammarPoint = { id: string; level: 1 | 2 | 3; title: string; pattern: string; explanation: string; exampleIds: string[] };

type Lesson = {
  id: string; stage: 1 | 2 | 3; index: number;   // global order
  title: string; theme: string;
  wordIds: string[]; newCharIds: string[];
  grammarId?: string; sentenceIds: string[];
};
```

Content ships as one JSON file per stage (`hsk1.json`, `hsk2.json`), plus `syllables.json`, `manifest.json` and the audio packs. Content is loaded into memory at startup, which is small: under 3 MB of text for v1.

### 6.3 User data (Dexie / IndexedDB)

The model is event-sourced. **`events` is the source of truth.** Every other table is a projection that can be rebuilt by replaying the events.

```ts
// Source of truth, append-only. Never updated, never deleted.
type Event = {
  id: string;                   // UUIDv7
  ts: number;                   // epoch milliseconds (UTC)
  tzOffsetMin: number;          // local offset at event time (for study-day maths)
  deviceId: string;             // a single device in v1; needed for v2
  contentVersion: number;
  type: EventType;
  payload: unknown;             // typed per EventType
};

type EventType =
  | 'review'                // { cardId, rating 1-4, grader: 'auto' | 'self', responseMs, answer?, errorTags[] }
  | 'review.override'       // { reviewEventId, newRating }  ("I knew that")
  | 'card.unlock'           // { cardId, reason }
  | 'card.suspend' | 'card.unsuspend'
  | 'lesson.start' | 'lesson.complete'   // { lessonId }
  | 'items.markKnown'       // { itemIds[] }
  | 'practice.attempt'      // { kind: 'sentence-bank' | 'sentence-fill' | 'sentence-trans' | 'tone-single' | 'tone-pair' | 'trace' | 'word-reading' | 'word-listen' | 'zhuyin-symbol' | 'zhuyin-spell' | 'zhuyin-type', itemId, correct, errorTags[], responseMs, toneKey?, wordIds?, symbols? }
  | 'activity.tick'         // { activeMs }  (batched every 15 s)
  | 'settings.change'       // { key, value }
  | 'content.migrate';      // { from, to, remap }

// Projections (rebuildable)
type CardRow = {
  id: string;                   // `${facet}:${itemId}`, e.g. "reading:w_000123"
  facet: Facet; itemId: string;
  fsrs: FsrsCardState;          // due, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state, last_review
  unlockedAt: number; suspended: boolean;
};
type Facet = 'meaning' | 'reading' | 'listening' | 'writing' | 'tradReading';

type DailyStat = { studyDay: string /* YYYY-MM-DD */; activeMs: number; reviews: number; newCards: number;
                   dueAtStart: number; dueCleared: boolean; streakCredit: boolean };
type ToneStat  = { key: string /* "T3>T2" for single syllables, "P3-3" for pairs, "Zㄅ" for a zhuyin symbol (last 10) */; recent: boolean[] /* last 40 attempts */ };
type WeakItem  = { itemId: string; reasons: ('difficulty' | 'lapses' | 'sentence')[]; since: number };
type LessonProgress = { lessonId: string; startedAt?: number; completedAt?: number };
type Settings  = { key: string; value: unknown };
type Meta      = { key: 'deviceId' | 'backupDirHandle' | 'lastBackupAt' | 'schemaVersion' | 'contentVersion'; value: unknown };
```

Dexie indexes:
- `events`: `id, ts, type, [type+ts]`
- `cards`: `id, facet, itemId, fsrs.due, [facet+fsrs.due]`
- `dailyStats`: `studyDay`

**Rebuild rule:** `rebuildProjections()` clears every projection and replays `events` in `(ts, id)` order. It must produce exactly the same state as the incremental path. A property-based test enforces this (§19).

## 7. SRS engine (FSRS)

### 7.1 Parameters
- **ts-fsrs** (v6, model **FSRS-7**, pinned in M5) with these settings (v6 option names in brackets):
  - `request_retention = 0.90` (`desiredRetention`)
  - `maximum_interval = 365` days (`maximumInterval`)
  - `enable_fuzz = true` (`enableFuzz`; fuzz is seeded from the card state, so replay stays exact)
  - short-term (learning) steps on: learning steps `1m, 10m`; relearning step `10m` (`allowModelOverride: false` keeps the steps)
- Default weights at first. Personal weights are optimised once there are ≥ 1,000 reviews; the optimiser is run offline from an export (ROADMAP v2-M2). Weights are stored in `settings.fsrsWeights` with the date they were fitted.
- The FSRS version and the weights in use are recorded with every review event, so replay is exact.

### 7.2 Facets (one card per item per facet)

| Facet | Item | Prompt → answer | Unlocks when | Grader |
|---|---|---|---|---|
| `meaning` | word | Hanzi (+ audio after reveal) → recall the meaning, reveal, grade yourself | Its lesson is completed | Self |
| `reading` | word | Hanzi → type pinyin with tone numbers | Its lesson is completed | Auto |
| `listening` | word | Audio only → pick the word from 6 similar-sounding options | `meaning` stability ≥ 3 days | Auto |
| `writing` | character on the handwriting list | English + pinyin + audio → write with no outline | Its lesson is completed and the intro trace is done | Auto (stroke mistakes) |
| `tradReading` | word with `tradDiffers` | Traditional form → recall the meaning | Setting on **and** `meaning` stability ≥ 21 days | Self |

Expected v1 card count: about 1,265 × 3 word facets plus 297 writing cards, so **≈ 4,100 cards**. The optional traditional-reading card adds up to about 1,000 more.

### 7.3 Rating maps (auto graders)

| Facet | Again (1) | Hard (2) | Good (3) | Easy (4) |
|---|---|---|---|---|
| reading | Any syllable or tone wrong | All correct, response > 15 s | All correct | Only via override |
| listening | Wrong pick | Correct, response > 10 s | Correct | Only via override |
| writing | ≥ 3 stroke mistakes, or a hint used | 1–2 mistakes | 0 mistakes | Only via override |
| meaning (self) | "Forgot" | — | "Got it" | "Easy" |

- **Override:** after an automatic "Again", the button **I knew that** (key `O`) appends a `review.override` event that changes the rating to Good. The rule is one override per review. Overrides are counted in Stats, so a habit of overriding shows up.
- **Error tags** recorded on reviews: `tone`, `syllable`, `initial`, `final`, `stroke-order`, `stroke-shape`, `confused-with:<itemId>`. Remediation (§13) uses them.

### 7.4 Session ordering
- Due cards are sorted by **retrievability ascending** (most at risk first).
- **Sibling spacing:** two facets of the same word are kept at least 15 cards apart within a session. Nothing is buried, because burying would inflate the next day's backlog.
- Facets are interleaved, with at most 5 cards of one facet in a row.
- Learning-step cards (1m and 10m) are reinserted at their due time within the session.

## 8. Daily session planner

### 8.1 Pacing
- **New words per day: 8** (setting range 0–20). Today stops offering lessons once the words taught that day reach this number; words marked as known don't count, and Path still lets you run ahead. At 1 lesson a day, HSK 1–2 takes ≈ 157 study days, leaving about 23 days of slack in the 6-month window.
- New characters arrive with their lessons, roughly 4 a day. Writing cards arrive at roughly 1–2 a day, because only handwriting-list characters get them.

### 8.2 Default 90-minute plan

| Block | Minutes | Content |
|---|---|---|
| 1. Reviews | 35 | All due FSRS cards (§7.4) |
| 2. New lesson | 17 | Intro, trace, grammar, quick check (§9.1) |
| 3. Writing | 15 | Due writing cards, then tracing practice for this lesson's characters |
| 4. Sentences | 13 | Sentence exercises for the current and recent lessons (§9.4) |
| 5. Weak spots | 10 | Tone patterns and weak words (§13) |

- Blocks are suggestions; you can skip or reorder them. Reviews always come first by default.
- A **60-minute preset** (25 / 15 / 8 / 7 / 5) and a **120-minute preset** (45 / 20 / 20 / 20 / 15) are available in Settings.
- **Expected steady state:** roughly 250 reviews a day after about 2 months, at about 8 s each, which is about 35 minutes. Stats shows a 30-day review forecast so you can see load coming.

### 8.3 Backlog throttle
- Starting a new lesson is **blocked** while `dueNow > 1.5 × (mean daily reviews over the last 7 study days)`, with a floor of 100.
- A banner explains why and shows how many reviews remain until new lessons unlock.
- After a missed day, reviews are never capped; the throttle protects new-card intake instead.

### 8.4 Study day
- A **study day starts at 04:00 local time.** `studyDay` is computed from `ts + tzOffsetMin - 4h`.
- A time-zone change, for example when travelling, can make a study day longer or shorter. It never double-counts, because days are keyed by the `studyDay` string.

## 9. Exercise catalog

Every exercise is a React component with the same shape: `{ item, onResult(result) }`. The pure `domain/grading` functions turn a result into a rating or a practice attempt.

### 9.1 Lesson flow (about 17 minutes)
1. **Intro cards (EX-INTRO), one per word:**
   - large hanzi with traditional underneath, if it differs
   - pinyin in tone colours, with zhuyin if that is turned on
   - audio (autoplay, `R` to replay)
   - meanings and classifiers
   - components and etymology hint
   - stroke animation for each new character
   - one example sentence
   - **record and compare** (EX-RECORD)
2. **Trace (EX-TRACE)** each new character, with its outline shown. A card beside the pad shows the character's pinyin, meaning and parts, and the word that first teaches it; that word plays when the character opens, and again on `R`. The result is recorded as a `practice.attempt`.
3. **Grammar card**, if the lesson has a grammar point: the pattern, the explanation and 2 examples.
4. **Quick check:** each new word gets one `meaning` pass and one `reading` pass as learning steps. These become the cards' first reviews.
5. **3–5 sentence exercises** using this lesson's words.
6. `lesson.complete` creates and unlocks the cards.

### 9.2 Card exercises (FSRS)
- **EX-MEANING** (`meaning`): the hanzi is shown. `Space` reveals the meanings, pinyin, audio and example. Then `1` Forgot, `2` Got it, `3` Easy.
- **EX-READING** (`reading`): the hanzi is shown and you type pinyin into the pinyin input (§11.3). `Enter` submits. Feedback marks each syllable and each tone separately.
- **EX-LISTEN** (`listening`): the audio autoplays. Six options are shown in hanzi only: the target plus 5 distractors. Distractors are chosen by sound similarity: same syllables with different tones first, then the same initial and final, then the same final. Keys `1`–`6` pick an option.
- **EX-WRITE** (`writing`): the prompt shows the English, pinyin and an audio button. HanziWriter quiz mode runs with no outline, and the hint appears after 3 misses (§10).
- **EX-TRAD-READ** (`tradReading`): the traditional form is shown, and the reveal works like EX-MEANING.

### 9.3 Tone exercises (practice, no FSRS)
- **EX-TONE-SINGLE:** a human-recorded syllable plays (from audio-cmn), and you pick its tone with `1`–`5`.
- **EX-TONE-PAIR:** a two-syllable word plays, and you pick its tone pair from a 4 × 5 grid, or type it as two digits.
- Results update `ToneStat`, which feeds the weak-spot logic (§13).

### 9.4 Sentence exercises (practice, no FSRS — decided)
- **EX-SENT-BANK:**
  - You see an English sentence and assemble the Chinese from tiles: the correct tiles plus 2 distractors.
  - Any order in `acceptedOrders` counts as correct.
  - Keyboard: type a tile's number or its pinyin initial to place it, and Backspace to undo.
- **EX-SENT-FILL:** a Chinese sentence has one blank, and you choose from 4 words. Distractors share the same part of speech and come from recent lessons.
- **EX-SENT-TRANS:**
  - A Chinese sentence is shown (audio optional). You type an English translation and then reveal the reference.
  - You grade yourself: Matched / Partly / Missed.
  - Free translation is never auto-graded.
- **Outcome:** a `practice.attempt` event. A wrong answer adds the involved words to `WeakItem` with reason `sentence`. It **never** changes an FSRS card.

### 9.5 Record and compare (EX-RECORD)
- Uses the browser's built-in audio recording (`MediaRecorder`). Recordings stay in memory only and are discarded after the exercise; they are never stored.
- The UI shows two buttons, **Reference** and **You**, and v1 adds a simple waveform for each. A pitch-contour overlay is v2.

### 9.6 Zhuyin module (optional v1 milestone, see §12.4)
- EX-ZY-SYMBOL, EX-ZY-SPELL and EX-ZY-TYPE.

## 10. Character writing

- **Library:** HanziWriter, using its quiz mode for graded writing and its animate and outline modes for introduction and tracing.
- **Data:** hanzi-writer-data (stroke paths and medians) and Make Me a Hanzi `dictionary.txt` (decomposition, radical, etymology).
  - Coverage is verified: all 899 simplified HSK 1–3 characters are present.
  - Every standard Taiwan traditional form is also present. The only missing forms are rare variants, such as 爲 and 説, which are not used.
- **Stroke order** follows the mainland (PRC) standard that the data encodes. Where Taiwan's Ministry of Education order differs, `strokeOrderNote` says so. Grading always follows the data.
- **Writing area:** 640 × 640 px CSS on a faint 米字格 (rice-grid) guide, with nothing else clickable within 40 px. When tracing, the character card sits to its right.
- **Pen handling:**
  - `touch-action: none` on the writing area; `contextmenu` is prevented there, which blocks the Windows Ink press-and-hold right-click.
  - Strokes begin only on `pointerdown` with a button pressed. Hover `pointermove` is ignored.
  - `pointerType` is logged once per session so a broken setup can be diagnosed.
  - Brush rendering that uses pressure is out of scope; the brush feel comes from the stroke styling.
- **Grading:**
  - `onMistake` increments a mistake count, and `totalMistakes` comes from `onComplete`.
  - `showHintAfterMisses = 3`. Using a hint counts as Again.
  - Leniency is the default (1.0) and adjustable in Settings between 0.8 and 1.5.
- **Multi-character words** are written one character after another. Word-level writing is not graded in v1; writing cards are per character.

## 11. Pronunciation, tones and audio

### 11.1 Audio sources, in priority order

| Need | Source | Licence |
|---|---|---|
| Single syllables with tone (1,707) | `hugolpz/audio-cmn` syllable recordings (human, Chen Wang) | CC BY-SA |
| Words (CN voice) | `audio-cmn` HSK recordings (human, Yue Tan), **only for single-reading words**; Kokoro otherwise | CC BY-SA / Apache-2.0 model |
| Sentences (CN voice) | Kokoro (Mandarin voices), generated offline | Apache-2.0 |
| TW voice (words and sentences) | **BreezyVoice**, if the trial passes (§12.3) | Apache-2.0 code; model licence to verify |
| Fallback when audio is missing | Web Speech API, `zh-CN` voice, shown with a "TTS" badge | — |

- **Words with several readings** (行 háng/xíng, 了, 得, 长 …) never use `audio-cmn` word files, because those files are keyed by hanzi only and could carry the wrong reading. They use Kokoro, with the reading forced from our pinyin.
- **Processing:** trim silence, normalise loudness to −16 LUFS, and encode as **Opus 32 kbps mono** (`.ogg`).
- **Packs:** `hsk1-audio`, `hsk2-audio` and `syllables`. Each is downloaded once into the Cache API from Settings → Offline, which shows its progress.
- **Audio QA:** a dev-only page lists every clip with play and flag buttons. Flags are exported to `content/reports/audio-flags.json` and fixed in the next content release.

### 11.2 Tone colours (on by default, can be switched off)
T1 vermilion, T2 ochre, T3 jade, T4 indigo, T5 (neutral) grey. The hex values are in §17.1. Colour is never the only signal: tone marks are always shown too.

### 11.3 Pinyin input and normalisation
- **Input:** letters plus tone digits (`ni3hao3`, `ni3 hao3`).
  - The field renders tone marks live: `nǐhǎo`.
  - `v` and `u:` both mean `ü`.
  - Apostrophes and spaces are ignored.
  - Input is case-insensitive.
- **Neutral tone:** `5`, `0` or no digit are all accepted, but only on syllables whose expected tone is 5.
- **Accepted answers:**
  1. The citation reading from the data.
  2. The spoken tone-change (sandhi) forms for 一, 不 and 3-3 sequences, accepted with a note: "Spoken: ní hǎo".
  3. `pinyinTW`, where one exists (§12).
  4. 儿化 (the "-r" ending): accepted as the data writes it.
- **Feedback:** each syllable is compared separately, and a wrong syllable gets error tags (`initial`, `final` or `tone`) that feed remediation.
- **Several readings:** a card always tests the reading of *that word*. Where two taught words share the same hanzi (长 cháng / zhǎng), the reading card also shows the meaning and the meaning card also shows the pinyin, so you know which one is asked. Single characters with several readings are never tested on their own.

## 12. Taiwan layer

### 12.1 Taiwan mode (a global setting: `region = 'global' | 'taiwan'`)

| Aspect | Global (default) | Taiwan mode |
|---|---|---|
| Hanzi shown large | Simplified | **Traditional** (simplified shown small) |
| Script you write | Simplified | Simplified (unchanged) |
| Reading shown first | Mainland | **Taiwan**, where it differs |
| Term shown first | Mainland | **Taiwan variant**, where one exists |
| Voice | CN | **TW**, if available |
| Accepted readings | Both | Both |
| FSRS cards | Unchanged | **Unchanged** (same IDs, same schedule) |

The Taiwan term leads on lesson intro cards, card answers and Library pages. A card's question still shows the word it schedules, in traditional, because the reading and the recording belong to that word. Sentence tiles are traditional too.

Taiwan mode changes only *presentation*. Because grading always accepts both readings, switching modes never invalidates review history.

### 12.2 Variant data
- **Taiwan readings:** CC-CEDICT "Taiwan pr." annotations, plus authored corrections in `content/authored/tw_variants.yaml`. Examples: 星期 xīngqí, 垃圾 lèsè, and 和 hàn as a conjunction.
- **Taiwan terms:** an authored table of about 100–200 entries for HSK 1–3. Examples: 出租车 → 计程车/計程車, 地铁 → 捷运/捷運, 土豆 → 马铃薯/馬鈴薯, 打印 → 列印.
  - Each entry is cross-checked against the OpenCC `s2twp` phrase dictionary and CC-CEDICT "(Tw)" labels.
  - In global mode the variant shows as a "TW:" note.
- **儿化 words** (哪儿, 这儿, 一点儿): the Taiwan form (哪里/哪裡, 这里, 一点) is shown as the TW variant.
- **Traditional forms:** OpenCC `s2tw` (Taiwan standard glyph forms: 為, 說). They are reviewed in the coverage report.

### 12.3 BreezyVoice trial (go/no-go, ROADMAP M13)
The trial **passes** only if all four conditions hold:
1. The licence on the model weights permits redistributing the generated audio.
2. The speaker voice it imitates comes from an **openly licensed recording made with the speaker's consent**, or is a default speaker the model ships with. No one's voice is cloned without consent.
3. On a blind check of 50 words and 20 sentences, at least 90% have correct tones and readings.
4. It runs on CPU in this pipeline within a reasonable time (≤ 6 h for all of v1).

If it fails, Taiwan mode keeps the CN voice and shows Taiwan readings as text notes.

### 12.4 Zhuyin
- **Display (v1, core):** Settings → Pronunciation display offers *Pinyin*, *Pinyin + Zhuyin* or *Zhuyin*. It follows the region's reading.
- **Zhuyin & 大千 module (optional v1 milestone, after you finish HSK 1):**
  - **EX-ZY-SYMBOL:** hear a sound and pick its symbol. This covers all 37 symbols plus the tone marks ˊ ˇ ˋ ˙.
  - **EX-ZY-SPELL:** given the pinyin, build the zhuyin spelling from symbol tiles.
  - **EX-ZY-TYPE:** type known words on an on-screen 大千 (standard) keyboard map that mirrors your physical keys. The app reads key codes, so it needs no operating-system input method.
- Progress is tracked as practice attempts, which list each symbol asked for and whether it was right (`symbols`). Each of the 37 symbols gets a mastery score, and the module is done when every symbol is above 90% over its last 10 attempts. The tone marks are drilled and scored too, but don't count towards completion.

## 13. Remediation

### 13.1 Weak words and characters
An item is weak if **any** of the following is true:
- the FSRS difficulty of any of its cards is ≥ 7
- it has ≥ 2 lapses in the last 30 days
- a sentence exercise flagged it (reason `sentence`)

An item stops being weak after 3 consecutive successful reviews, or 14 days with no new trigger.

### 13.2 Weak tones
- `ToneStat` keys:
  - single syllables, as heard → answered (`T3>T2` and so on)
  - two-syllable tone pairs `P{a}-{b}`, 20 patterns
- Data comes from tone drills and from the tone tags on reading cards.
- A pattern is **weak** if its error rate is above 25% over its last 40 attempts, with at least 10 attempts.

### 13.3 Weak-spots block (10 minutes)
- About 5 minutes of tone drills, weighted towards the weakest patterns using recorded syllables and words with that pattern.
- About 5 minutes on weak words, with mixed exercise types.
- These are **practice attempts and do not touch FSRS**, because extra off-schedule reviews would distort it.

## 14. Progress tracking

- **Active time:**
  - Time counts while the app tab is visible and focused **and** there was input (key, pointer or audio play) in the last 60 s.
  - The counter ticks every 5 s and is persisted every 15 s as `activity.tick`.
- **Streak:** a study day earns credit if `dueCleared` (every card due at the start of that day was reviewed) **or** `activeMs ≥ 30 min`.
  - The streak counts consecutive credited days.
  - There are no streak freezes in v1.
- **Stats screen:**
  - streak calendar heatmap
  - active minutes per day against the 60–120 min band
  - true retention per facet (share of Good or better on review-state cards, over 7 and 30 days)
  - 30-day review forecast
  - words learned per stage against the 6-month target line
  - tone-mistake heatmap (5 × 5 singles and 4 × 5 pairs)
  - top 20 weak items
  - override count

## 15. Content pipeline

No manual data entry. Everything is either fetched from a pinned source or authored as structured text that a validator checks.

### 15.1 Stages (`uv run pipeline <stage>`; `all` runs them in order)
1. **fetch:** download the pinned sources in `sources.lock.json` and verify their sha256 hashes. Sources:
   - complete-hsk-vocabulary
   - CC-CEDICT (`www.mdbg.net`)
   - Make Me a Hanzi
   - hanzi-writer-data
   - audio-cmn
   - Tatoeba (cmn–eng pairs)
   - HSK 3.0 handwriting and grammar lists
   - Noto CJK fonts
2. **normalize:** a canonical word table for HSK 1–2 (later 3), with numbered pinyin and IDs assigned through the registry.
3. **enrich:**
   - CEDICT Taiwan pronunciations
   - Make Me a Hanzi decomposition and etymology
   - handwriting flags
   - frequency ranks
   - OpenCC traditional forms (s2tw) and the `tradDiffers` flag
   - zhuyin
   - learner glosses: `authored/meanings.yaml` replaces the CC-CEDICT meanings where their first sense is rare or misleading (药 "leaf of the iris")
4. **plan:** read the authored `lessons/hsk{N}.yaml` (word IDs per lesson, theme, grammar) and check the ordering rules (§4.2).
5. **sentences:**
   - Read the authored `sentences/hsk{N}/*.yaml`.
   - Add Tatoeba candidates that pass the vocabulary check.
   - Segment with jieba using a custom dictionary of all HSK words, then apply any curated `tokens` overrides.
6. **convert:** generate the traditional sentences with OpenCC `s2twp`, then run a `t2s` round-trip check and a check that each word's own traditional form is in the sentence; mismatches go to a review report.
7. **validate** (fails the build):
   - every HSK word is in exactly one lesson
   - every sentence word is known by `minLessonIndex`
   - no unknown tokens
   - every character has stroke data
   - every word has CN audio, or is listed in `reports/missing-audio.json`
   - pinyin syllables are valid
   - IDs are stable compared with the previous version
   - licence fields are present
8. **audio:** select the source per §11.1, then process and encode. The output is idempotent, cached by content hash.
9. **fonts:** subset Noto Serif SC/TC and Noto Sans SC/TC to the union of all content characters, UI strings and pinyin glyphs, as WOFF2.
10. **emit:** write `app/public/content/v{N}/`, the manifest and the coverage reports.

### 15.2 Authoring rules (for content written in sessions with Claude)
- **Lessons and grammar** are authored once per stage as YAML, reviewed through the validator report, and committed.
- **Sentences:**
  - At least 5 per lesson. Each new word appears in at least 2 sentences in its own lesson or the next 3.
  - They are written in standard simplified Mandarin, used globally. Taiwan-specific settings are allowed but not required.
  - Each one has an English translation and optional `acceptedOrders`.
- **Licence:** authored content is CC0, recorded in `content/authored/LICENSE`.
- **Quality loop:** a sentence you flag in the app goes to the next authoring pass through an exported flag list.

### 15.3 Network hosts needed by the pipeline (in a cloud session)
- **To request when the pipeline is built:** `www.mdbg.net` (CC-CEDICT), `huggingface.co` (Kokoro, BreezyVoice) and the Tatoeba download host.
- **Already allowed:** GitHub, raw.githubusercontent.com, npm, PyPI and fonts.gstatic.com.

## 16. Persistence, backup and recovery

### 16.1 Origin pinning
IndexedDB belongs to an *origin*, meaning the scheme, host and port together. If the port changes, the data appears to vanish.

The app is therefore always served at `http://localhost:5317`:
- `vite preview --port 5317 --strictPort`
- The PWA is installed from that address.
- The app shows a red banner if it is ever opened from any other origin.

### 16.2 Durability
- On first run the app calls `navigator.storage.persist()`, and Settings shows the status. If storage is not persistent, a banner explains how to fix it.
- **Daily automatic backup:**
  - On the first app start of each study day, or at end of session, the app writes `hanzi-studio-YYYY-MM-DD.json.gz` to the backup folder chosen through the File System Access API. The folder handle is kept in Dexie, and Edge's "Allow on every visit" means no prompt each day.
  - Contents: every event (as NDJSON), the settings, and a projection snapshot for fast restore.
  - Retention: the last 30 daily files plus the first file of each month.
- **Review log:** Settings → Data also exports the reviews as CSV (`card_id, review_time, review_rating, review_duration`) for the open-source FSRS optimiser.
- **Manual export and import** in Settings → Data. Import **merges by event ID**: duplicates are ignored, and projections are rebuilt afterwards.
- **Schema migrations** use Dexie version upgrades. They are never allowed to modify `events`; projections are simply rebuilt.

### 16.3 Content migrations
- When `contentVersion` increases, the stable IDs keep every card valid.
- Items that are removed have their cards **suspended, not deleted**.
- Renamed natural keys are handled by the registry.
- A `content.migrate` event records each upgrade.

## 17. UI/UX design system

### 17.1 Colour tokens

| Token | Hex | Use |
|---|---|---|
| `--lacquer-700` | `#8B1E1E` | Brand mark, main buttons, active navigation |
| `--lacquer-800` | `#6E1414` | Main button hover and pressed states |
| `--lacquer-50` | `#F7E9E4` | Brand-tinted surface (selected row) |
| `--paper-50` | `#FBF7EE` | App background (rice paper) |
| `--paper-100` | `#F4ECDA` | Cards and panels |
| `--paper-200` | `#E9DDC3` | Dividers, disabled fills |
| `--gold-500` | `#B08D4C` | Hairlines, borders, progress rings, seal outlines. **Never text.** |
| `--gold-300` | `#D6BE8A` | Subtle gold fills and highlights |
| `--ink-900` | `#1F1A17` | Main text, hanzi |
| `--ink-700` | `#4A403A` | Secondary text |
| `--ink-500` | `#6B6057` | Muted text, neutral tone |
| `--jade-600` | `#2F6B4F` | Correct-answer feedback |
| `--umber-600` | `#5A3E36` | Wrong-answer feedback (always with a ✕ icon and text) |
| `--tone-1` | `#B5341E` | Vermilion |
| `--tone-2` | `#7F5B17` | Ochre |
| `--tone-3` | `#2F6B4F` | Jade |
| `--tone-4` | `#2E4A7D` | Indigo |
| `--tone-5` | `#6B6057` | Grey |
| `--on-accent` | `#FBF7EE` | Text and marks on lacquer, jade and umber fills (added in v2-M3) |

Colour rules:
- **Red is never used for "wrong".** In Chinese design red reads as good and lucky, and here it is the brand colour.
- All text pairs must reach WCAG AA (4.5:1) on `--paper-50` and `--paper-100`. A token contrast test in CI enforces this.
- Gold fails AA as text, which is why it is restricted to lines and borders.

**Dark "lacquer" theme (v2-M3).** The same tokens are redefined under `:root[data-theme='dark']`; Settings → Study → Theme chooses Light (default), Dark or Match the system. The look follows Chinese lacquerware: warm lacquer black instead of pure black, rice-paper cream text, cinnabar (朱) accents and gilt hairlines. Accents are lighter than in the light theme so they read as text on black, which is why text on them (`--on-accent`) turns dark.

| Token | Dark hex | Token | Dark hex |
|---|---|---|---|
| `--paper-50` | `#17110E` | `--ink-900` | `#F1E6D0` |
| `--paper-100` | `#211915` | `--ink-700` | `#D2C3A8` |
| `--paper-200` | `#352A22` | `--ink-500`, `--tone-5` | `#AA9A80` |
| `--lacquer-50` | `#2E1714` | `--jade-600`, `--tone-3` | `#78BB95` |
| `--lacquer-700` | `#D9654F` | `--umber-600` | `#CDA58C` |
| `--lacquer-800` | `#E77D66` | `--tone-1` | `#F08A68` |
| `--gold-500` | `#86693B` | `--tone-2` | `#D9AE5A` |
| `--gold-300` | `#5B4A2E` | `--tone-4` | `#93ABE0` |
| `--on-accent` | `#17110E` | | |

The contrast test checks every pair above in both themes, and the axe sweep runs every route in both.

### 17.2 Typography
- **Hanzi display:** Noto Serif SC, or TC when Taiwan mode shows traditional.
  - Hero size: 160 px.
  - Card size: 96 px.
  - Inline size: 1.25× body.
- **UI and pinyin:** Noto Sans SC/TC for CJK, and a Latin face with full pinyin diacritic coverage (Noto Sans).
  - Pinyin is set at 24 px on cards.
  - Tabular figures in Stats.
- **Scale:** 12 / 14 / 16 (body) / 20 / 24 / 32 / 48 / 96 / 160.
- Fonts are subset at build time, with roughly a 1.5 MB total budget for all four faces.
- **Editorial touches:**
  - generous whitespace
  - left-aligned text blocks
  - small-caps section labels with letter-spacing
  - thin gold rules between sections

### 17.3 Shape, texture, motion
- **Spacing:** 4 px base, with a 12-column grid and a maximum content width of 1200 px.
- **Radii:** 4 px for controls and 8 px for cards. Pill shapes are avoided.
- **Borders:** 1 px gold hairlines, and no heavy shadows. Elevation is at most `0 1px 2px rgb(31 26 23 / .06)`.
- **Texture:** an optional faint paper-grain SVG noise at about 3% opacity, which can be switched off.
- **Motifs:**
  - The **seal stamp** (印章) appears only for lesson completion and streak milestones: a lacquer-red square seal with a simplified 学 in reversed paper colour.
  - The 米字格 grid appears only in writing areas.
  - There are no dragons, lanterns, cloud patterns or brush-imitation UI fonts.
- **Motion:** 150–250 ms ease-out, and the seal stamp has one 400 ms "press" animation. `prefers-reduced-motion` turns all motion off except the stroke animations, which you start yourself.

### 17.4 Components
`Button` (primary, secondary, ghost) · `HanziDisplay` (simp/trad, sizes) · `Pinyin` (tone colours, zhuyin) · `AudioButton` · `RecordCompare` · `ProgressRing` · `SealStamp` · `FeedbackBar` (correct/wrong) · `KeyHint` · `WritingPad` · `TileBank` · `ChoiceGrid` · `PinyinInput` · `StatCard` · `Heatmap` · `Banner` (info, warning, error) · `LessonNode` · `ModeBadge` (CN/TW).

A dev-only `/dev/styleguide` route renders every component in every state.

### 17.5 Keyboard map
- **Global:** `G` then `T` / `P` / `L` / `S` navigates to a screen.
- **Session:**
  - `Space`: reveal / continue
  - `1`–`6`: grade or pick
  - `Enter`: submit
  - `R`: replay audio
  - `O`: override ("I knew that")
  - `E`: edit or flag the item
  - `Esc`: pause
- **Writing:** `H` shows a hint, which counts as Again, and `U` undoes the last stroke during tracing only.
- Every action has a visible `KeyHint`.

## 18. Screens

The layout is for desktop at 1280 px or wider. A left sidebar holds the navigation, with the brand mark at the top.

1. **Today:**
   - A greeting with the date and study day.
   - A progress ring for active minutes against the goal.
   - The day's plan as 5 block cards with estimated minutes. Each card shows its state: pending, in progress or done.
   - Streak, reviews due, and the next lesson.
   - The backlog banner, when it applies.
   - A Start button that begins the next block.
2. **Path:**
   - A vertical editorial "table of contents" with HSK 1 → 2 → 3 as chapters (3 locked in v1).
   - Each lesson node shows its state: locked, available, completed, or "has weak items".
   - Clicking a completed lesson opens its words in the Library.
3. **Session:**
   - A full-screen, distraction-free view with a thin progress bar and the block name.
   - The FeedbackBar slides up from the bottom.
   - Pausing saves position; you can resume.
4. **Lesson:** the lesson flow from §9.1, entered from Today or Path.
5. **Practice:**
   - Free writing: choose any known character and trace or quiz.
   - Tone drills, chosen manually or weighted by weakness.
   - Weak spots.
   - Sentence practice.
   - The Zhuyin module (once unlocked).
6. **Library:**
   - Search by hanzi, pinyin with or without tones, English, or zhuyin.
   - Filter by stage, lesson, weak, or facet state.
   - A detail page for each word or character showing every field, its cards with their FSRS state, its history, and buttons to flag, suspend or mark as known.
7. **Stats:** as in §14.
8. **Settings:**
   - Study: new words per day, daily plan preset, region (global/Taiwan), pronunciation display, tone colours, traditional-reading card, writing leniency, writing cards for all characters.
   - Audio: voice, packs download.
   - Data: backup folder, backup now, export, import, persistence status, rebuild projections.
   - Setup checklist (§3).
   - Licences.
9. **Onboarding (first run):**
   - Setup checklist.
   - Choose the backup folder.
   - Request persistent storage.
   - Download the HSK 1 audio pack.
   - Optional "mark as known".

## 19. Testing strategy

- **Domain unit tests (Vitest):**
  - pinyin normalisation and acceptance (tone digits, ü, neutral tone, sandhi, TW readings)
  - rating maps
  - unlock rules
  - queue ordering and sibling spacing
  - backlog throttle
  - study-day maths, including the 04:00 boundary and time-zone changes
  - streak
  - weak-item and ToneStat rules
- **Replay determinism (property-based, fast-check):** for random event sequences, the incremental projections equal a full rebuild. The same must hold for import-merging any interleaving of duplicate events.
- **Content validation (pytest):** every rule in §15.1.7, plus snapshot counts per stage.
- **End-to-end (Playwright on Chromium):**
  - onboarding
  - completing lesson 1
  - a review session
  - writing a character with synthetic pen pointer events
  - export → wipe → import, with identical state afterwards
  - the offline reload after PWA install
  - Taiwan mode toggle, with no change to card state
- **Accessibility and design:** the token contrast test, plus axe checks on every route.
- **Performance budget:**
  - first load under 2 s on localhost before the audio packs
  - a session card transition under 50 ms
  - a full projection rebuild of 100k events under 5 s

## 20. v2 migration path

- **Backend:** Supabase (Postgres + Auth).
  - The `events` table matches §6.3 plus `user_id`.
  - Row-level security means a user can only see their own rows.
  - Projections stay on the client, rebuilt from events, so the server stores only events and settings.
- **Sync:** push local events the server lacks, then pull remote events the client lacks, both by UUIDv7 ID. Merging is idempotent because events are immutable, and conflicts cannot occur.
- **Device IDs** are already on every event, so the laptop comes back by syncing.
- **Content** stays static (hosted with the app). Content versions remain the same on every device.
- **Hosting:** static hosting for the app plus Supabase. Using a public URL is decided at v2.

## 21. Licensing

`LICENSES.md` lists every source with its licence, version and attribution text. A **Licences** page in the app renders it.

| Asset | Licence | Obligation |
|---|---|---|
| complete-hsk-vocabulary | MIT | Notice |
| CC-CEDICT | CC BY-SA 4.0 | Attribution; derived dictionary data shared alike |
| Make Me a Hanzi data | Arphic Public License | Include the licence |
| hanzi-writer / hanzi-writer-data | MIT / Arphic PL | Include the licences |
| audio-cmn recordings | CC BY-SA | Attribution; audio packs shared alike |
| Tatoeba sentences | CC BY 2.0 FR | Per-sentence attribution (author and ID) |
| Kokoro (generated audio) | Apache-2.0 | Notice |
| BreezyVoice (if adopted) | Apache-2.0 code; weights to verify | Per §12.3 |
| OpenCC, jieba, ts-fsrs, Dexie | Apache-2.0 / MIT | Notices |
| Noto CJK fonts | SIL OFL 1.1 | Include the licence; subsetting is allowed |
| Authored lessons and sentences | CC0 | — |
| App code | Decided in M0 (MIT suggested) | — |

## 22. Risks and items to verify (facts, not open decisions)

| # | Item | Verified in |
|---|---|---|
| R1 | The exact HSK 3.0 handwriting list and grammar list, and an openly usable source for each | M2 |
| R2 | How many HSK 1–2 words `audio-cmn` covers with a single reading | M6 |
| R3 | Kokoro Mandarin quality on isolated words (tones, neutral tone) | M6 |
| R4 | BreezyVoice weights licence and an available consented speaker | M13 |
| R5 | The Edge "Allow on every visit" permission persisting the backup folder across restarts on your PC | M4 (manual check) |
| R6 | Intuos Small with Windows Ink reporting `pointerType: 'pen'` in Edge | M8 (manual check) |
| R7 | Review load exceeding 45 min/day | Monitored in Stats; mitigated by lowering new words per day |
| R8 | OpenCC traditional output errors on sentence-level conversion | M3 review report |

## 23. Glossary

- **Facet:** one tested skill of an item; each facet is its own FSRS card.
- **Study day:** a calendar day shifted to start at 04:00 local time.
- **Practice attempt:** an exercise result that is logged but never schedules anything.
- **Projection:** a derived table rebuilt from `events`.
- **Region / Taiwan mode:** a presentation preference that never changes grading or scheduling.
- **Sandhi:** a change of tone in connected speech (你好 → ní hǎo).
