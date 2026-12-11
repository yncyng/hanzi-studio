# Hanzi Studio — Implementation research

Researched 2026-12-12. This file records **implementation choices**. Where it disagrees with `SPEC.md`, SPEC wins unless the difference is called out under "Spec deltas" below.

---

## 1. HSK 1–2 open datasets

### 1.1 Word list: `drkameleon/complete-hsk-vocabulary` (MIT)
- Pinned at commit `7ac65bf1a6387d35f1ade478906172a19311c7f9`, file `wordlists/exclusive/new/{1,2}.json`.
- **Counts were checked against the pinned data and match §4.1:** 506 + 750 = 1,256 words and 598 distinct characters.
- Each entry has `simplified`, `radical`, `frequency` (rank), `pos[]` and `forms[]`. Every form carries its traditional form, transcriptions (`numeric` pinyin, `bopomofo`), `meanings[]` and `classifiers[]`.
- **Pitfall:** 221 of the 1,256 words (117 in L1, 104 in L2) have **more than one form**, because the forms come from CC-CEDICT. For example, 吧 has ba1, ba5 and bia1, and 白 has the surname Bai2 plus bai2. Picking the first form gives the wrong reading.
  - **Decision:** choose the form whose numeric pinyin matches the **official HSK pinyin** in `ivankra/hsk30` (§1.2). Ignore capitalisation, and treat 一/不 sandhi as equal. If nothing matches, fall back to the first lower-case form whose meanings don't start with "surname" or "variant of". The pipeline reports every fallback, and an authored `content/authored/readings.yaml` can override any word.
  - The other forms' meanings are **not** merged, so 吧 never shows "bar (loanword)".
- `frequency` is a rank, where lower means more common. It feeds the ordering rule "frequent words first".

### 1.2 HSK 3.0 handwriting and grammar lists: `ivankra/hsk30` (MIT) — **resolves R1**
- Pinned at commit `4ff9e3915ce87baaecd7ebe263085573a4ea3192`.
- `hsk30-chars.csv` has `Hanzi, Level, WritingLevel, Traditional, Freq, Examples`. `WritingLevel = 1` is the **elementary handwriting list of exactly 300 characters**, which matches the official 初等手写字表. **297 of them are in our HSK 1–2 character set** (the other 3 are level-3 characters).
- `hsk30-grammar.csv` holds the official grammar outline: **48 points at level 1 and 82 at level 2**. Each row has `Group / Category / Details / Content` in Chinese. A few rows are lists (for example "方位名词: 上、下…"). They are **reference input** for authoring `grammar/hsk{N}.yaml`; the English explanations are authored (CC0).
- `hsk30.csv` gives the official pinyin (`Pinyin`, plus `WebPinyin` with 一/不 sandhi marked) and CC-CEDICT keys for every HSK 3.0 term. It is the authority used to pick readings (§1.1).
- Licence note: the data is MIT-licensed and derived from PRC Ministry of Education documents. It goes into `LICENSES.md` as MIT, with the upstream chain noted.

### 1.3 CC-CEDICT (CC BY-SA 4.0)
- Downloaded from `https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz`. It is a rolling file, so the pipeline pins the **sha256 of the downloaded copy** in `sources.lock.json`, and an updated file shows up as a lock change.
- It is used for Taiwan pronunciations: the `Taiwan pr. [xx]` notes inside definitions, plus entries labelled `(Tw)`.

### 1.4 Make Me a Hanzi (`skishore/makemeahanzi`, Arphic PL)
- `dictionary.txt` is NDJSON with `character, definition, pinyin[], decomposition (IDS), radical, etymology{type, hint, semantic, phonetic}`, `matches`.
- `graphics.txt` is *not* needed, because stroke data comes from hanzi-writer-data.

### 1.5 hanzi-writer-data 2.0.1 (Arphic PL)
- Has one JSON file per character (`{strokes[], medians[], radStrokes[]}`, about 1–4 KB each). It is in the npm package, so no network fetch is needed beyond npm.
- **Decision:** the pipeline copies the 598 (later 899) needed files into `public/content/v{N}/strokes/{char}.json`. HanziWriter then loads them through a custom `charDataLoader` that fetches from that folder and is cached by the service worker. The app never calls a CDN.

### 1.6 Sentences
- Authored sentences (CC0) are the backbone. **Tatoeba** cmn–eng pairs are an optional top-up that must pass the vocabulary check. At HSK 1 vocabulary sizes very few Tatoeba sentences qualify, so authored content must cover 100% on its own.

## 2. SRS for a 1–2 h/day learner

### 2.1 Library: `ts-fsrs` 6.0.1 (MIT)
- v6 is a **breaking redesign**. `await DefaultScheduler({...})` returns a scheduler, and its options are camelCase: `desiredRetention`, `enableShortTerm`, `learningSteps`, `relearningSteps`, `enableFuzz`, `maximumInterval`, `version`, `weights`.
- **The default model is FSRS-7**, which keeps fractional elapsed days and models short-term memory. `review({card, grade, now})` returns `{card, revlog}` without mutating its input, and `scheduler.model.forgettingCurve(card, elapsedDays)` gives retrievability for the §7.4 sort.
- **Decision:** pin `version: 'FSRS-7'` explicitly, and record `{fsrsVersion, weightsHash}` on every review event (§7.1). FSRS-7 fits same-day learning steps better, because it models short-term memory instead of ignoring intra-day reviews.
- The config follows §7.1 exactly: retention 0.90, maximum interval 365, fuzz on, learning steps `['1m','10m']`, relearning steps `['10m']`.
- **Replay determinism:** check that fuzz is seeded from the card's state and time, not `Math.random`. The M5 test covers this; if it fails, compute the fuzz seed ourselves from the event ID.
- Node ≥ 24 is required, and Node 25.2 is installed.

### 2.2 Load model for 1–2 h/day
- At 8 new words/day × 3 word facets, plus ~1.9 writing cards/day (297 handwriting characters over ~157 days), the number of new cards per day is ≈ 26.
- FSRS at 90% retention with learning steps gives steady-state reviews of ≈ 8–10 × new cards/day, so ≈ 210–260 reviews/day by about day 60. At about 8 s each that is ≈ 30–35 min, which matches §8.2. The M5 60-day simulation measures this.
- The levers, if load exceeds 45 min (R7): lower new words/day; disable `listening` until `meaning` stability ≥ 3d (already the rule). **Don't** lower retention below 0.85, because that undercuts success criterion 3.

## 3. Stroke-order rendering

### 3.1 Library: `hanzi-writer` 3.7.3 (MIT)
- `HanziWriter.create(el, char, {width, height, padding, showOutline, showCharacter, strokeColor, outlineColor, highlightColor, drawingColor, drawingWidth, charDataLoader, leniency, showHintAfterMisses})`.
- `writer.quiz({onMistake, onCorrectStroke, onComplete({totalMistakes}), leniency, showHintAfterMisses})`, `writer.animateCharacter()`, `writer.cancelQuiz()`.
- **Undo** (`U` during tracing) is not a hanzi-writer feature. Tracing is implemented as a quiz with the outline visible, and *undo* restarts the quiz on the current stroke index; quiz mode accepts `quizStartStrokeNum` for this.
- **Pen input:** hanzi-writer listens to mouse and touch events. Chromium generates compatibility mouse events from Windows Ink pen input, so the pen works. The wrapper adds `touch-action: none`, suppresses `contextmenu`, and logs `pointerType` from a `pointerdown` listener once per session (§10, R6).
- **Rice grid:** the 米字格 is drawn as an SVG background layer under the HanziWriter SVG.
- **Playwright pen test:** dispatch mouse down/move/up along the character's stroke medians, scaled from the 1024-unit coordinate space with the y-axis flipped (hanzi-writer's transform: `y' = 900 - y`).

## 4. Audio and TTS reliability

### 4.1 Human recordings: `hugolpz/audio-cmn` (CC BY-SA)
- Layout: `64k/syllabs/cmn-{pinyin}{tone}.mp3` (1,707 syllables, recorded by Chen Wang) and `64k/hsk/cmn-{hanzi}.mp3` (≈ 5,600 HSK-2000 words and characters, recorded by Yue Tan). They are MP3s at 64 kbps.
- Files are keyed by **hanzi only**, so per §11.1 they are used only for words with a single reading. The pipeline decides "single reading" as: the word has exactly one distinct reading across all CC-CEDICT entries for that simplified form (ignoring surname-only entries).
- Fetching them per file from GitHub raw is fine for ~1,300 words plus ~1,707 syllables (about 25 MB). This avoids cloning the ~1 GB repository.

### 4.2 Synthetic CN voice: Kokoro
- `hexgrad/Kokoro-82M` (Apache-2.0) v1.0 has 8 Mandarin voices (`zf_xiaobei`, `zf_xiaoni`, `zf_xiaoxiao`, `zf_xiaoyi`, `zm_yunjian`, `zm_yunxi`, `zm_yunxia`, `zm_yunyang`), driven by the `misaki[zh]` G2P. `Kokoro-82M-v1.1-zh` adds ~100 Chinese voices and is the better candidate for R3.
- **Forcing readings:** misaki's zh G2P converts hanzi to pinyin and then to phonemes. To force *our* reading, call the pinyin-to-phoneme stage directly with our numbered pinyin instead of passing hanzi. This bypasses polyphone guessing. It is the key R3 verification in M6.
- CPU generation of ~2,000 clips at ~0.2–0.5 s each takes minutes, not hours.
- It needs `torch` for CPU (a ~200 MB wheel) and `ffmpeg` for loudness normalisation (`loudnorm=I=-16`) and Opus encoding (`-c:a libopus -b:a 32k -ac 1`). **ffmpeg is not installed yet**; M6 installs it with `winget install Gyan.FFmpeg`.

### 4.3 Fallback: Web Speech API
- Edge exposes local `Microsoft Huihui/Kangkang/Yaoyao` (zh-CN) voices when the Chinese speech pack is installed, plus *Online (Natural)* voices that need the network. The fallback prefers a local `zh-CN` voice, otherwise any `zh-CN` voice, and always shows the "TTS" badge.
- **Reliability caveats:** `speechSynthesis.getVoices()` is empty until `voiceschanged` fires; Chromium stops utterances longer than about 15 s; and some voices misread polyphones. The fallback therefore only plays **one word or sentence at a time**.

### 4.4 Recording (EX-RECORD)
- `MediaRecorder` with `audio/webm;codecs=opus` (supported in Edge). The waveform comes from `AudioContext.decodeAudioData` and is reduced to about 200 peaks.

## 5. Platform notes
- **Port pinning:** `vite preview --port 5317 --strictPort`, and the same for `dev`.
- **File System Access API:** `showDirectoryPicker({mode:'readwrite', id:'hanzi-backup'})`. Handles survive in IndexedDB. Before writing, call `queryPermission`; if the result is not `granted`, a `requestPermission` call needs a user gesture, so the backup runs on the first click of the day when needed. R5 is still the manual check.
- **Compression:** `CompressionStream('gzip')` is native in Edge, so no dependency is needed.
- **IDs:** UUIDv7 is 25 lines of code (48-bit ms timestamp + random bits), written in `domain/` with a test, so no dependency is needed.

## 6. Spec deltas found during research (recorded in SPEC.md in the same change)
1. **Writing cards:** the handwriting list gives **297** writing cards for HSK 1–2, not "about 200" (§7.2). The total is ≈ 4,065 cards.
2. **ts-fsrs v6 option names** are camelCase (`desiredRetention`, …), not `request_retention` (§7.1). The values are unchanged.
3. **FSRS model version:** FSRS-7 is pinned (§7.1 did not name a model version).
4. **Grammar counts:** 48 official rows at HSK 1 and 82 at HSK 2. Both fit the rule of at most 1 point per lesson (63 and 94 lessons). Some rows are word-class inventories (for example 方位名词 上、下…) rather than patterns. Those are taught through vocabulary, and only pattern rows become `GrammarPoint`s. Each authored point cites its official row number.
