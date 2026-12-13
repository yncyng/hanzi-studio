# Live testing: Hanzi Studio v1 (M1–M16) and v2-M1

A manual test pass as a real learner. Allow about 90 minutes. Work from top to bottom: later steps use the lesson and cards you make in earlier ones.

**Markers**, updated 2026-12-13:

| Marker | Meaning |
|---|---|
| 🆕 | New or changed since your last pass. Test it even if you did this section before. |
| ⏳ | You haven't reached it yet. |
| no marker | You tested it (sections 1, A and B) and nothing has changed since. |

Tick a box when the **Expected** result happens. If it doesn't, copy the template in [section 4](#4-bug-log).

## 1. Prerequisites and startup

### 1.1 Use the right build 🆕

Everything up to M16 is on the branch `m16-hardening`. If you have already merged the three pull requests, use `main` instead.

```powershell
cd "D:\Hanzi Studio\hanzi-studio"
```

```powershell
git switch m16-hardening
```

### 1.2 Install and start

You need Node 24 or newer (`node -v`).

```powershell
cd "D:\Hanzi Studio\hanzi-studio\app"
```

Only on a new copy, or if the next command complains about missing packages:

```powershell
npm ci
```

Start the app, and leave this window open:

```powershell
npm run dev
```

It always runs at `http://localhost:5317`. If it says the port is in use, close the other copy of the app; don't change the port, because your progress belongs to that address.

### 1.3 Open it in a separate test profile

**Don't test in the browser profile you will study in.** Every answer is saved for good, and test answers would change your real review schedule. In a second PowerShell window, this opens Edge with its own empty profile:

```powershell
Start-Process msedge -ArgumentList "--user-data-dir=$env:USERPROFILE\hanzi-qa-edge","--no-first-run","http://localhost:5317"
```

### 1.4 Quick visual check

- [ ] **Welcome page.** The first visit opens `/welcome`, titled "Welcome to Hanzi Studio".
  - **Expected:** cream background, dark red 学 logo and **Start studying** button, thin gold lines.
- [ ] **Fonts.** Press `F12` → **Network** → **Font**, then reload.
  - **Expected:** `serif-sc.woff2`, `sans.woff2` and `sans-sc.woff2` load from `/content/v1/fonts/` without errors. `serif-tc.woff2` loads only once a traditional character is on screen.
- [ ] **Console.** Open the **Console** tab on the Welcome page, then on Today.
  - **Expected:** no red errors.
- [ ] **Close the F12 panel** before you go on. While you are clicked into it, the study timer stops.

You may see a "Storage is not persistent" banner. That is normal in a new test profile.

### 1.5 Already known: no need to report

| # | What you will see | Why |
|---|---|---|
| K1 | Fixed in M16: see G8. | |
| K2 | Fixed in M16: see G9. A card's *question* still shows 打車, because its reading and recording belong to that word. | |
| K3 | After a lesson, the "New lesson" card says "✓ Done" and can't be clicked. "Paused (daily limit)" shows only if no lesson was finished that day. | "Done" takes priority over "Paused". |
| K4 | Below 1280 px wide, the page scrolls sideways. | Desktop layout, minimum 1280 px. |
| K5 | A new word's sound may start twice. | Only in `npm run dev`. |
| K6 | Reloading the page loses your place in a paused lesson. | Your place is kept in memory only. |

## 2. Walkthrough

### A. Setup, Today and the daily limit

- [ ] **A1. Start.** On the Welcome page, tick nothing and click **Start studying**.
  - **Expected:** Today opens with a "0 of 90 min" ring, "Reviews due 0", "Next lesson 1. Hello", five plan cards, and a **Start: New lesson** button.
- [ ] **A2. Backup folder.** Make an empty folder, for example `Documents\hanzi-qa-backups`. Go to **Settings** → **Data** → **Choose folder**, pick it, and allow access.
  - **Expected:** "Backup folder saved." Within about a minute, `hanzi-studio-YYYY-MM-DD.json.gz` appears in the folder. Before 04:00 the file carries yesterday's date, because a study day starts at 04:00.
- [ ] **A3. Limit reached.** In **Settings** → **Study**, set **New words per day** to `0`, then open **Today**.
  - **Expected:** the "New lesson" card is greyed out and says "Paused (daily limit)".
- [ ] **A4. Limit restored.** Set it back to `8` and open **Today**.
  - **Expected:** the card says "Pending" and can be clicked.

You check the study timer in **C1** and the real daily limit in **C9**.

### B. Lesson: new words, audio and tracing

- [ ] **B1. Start the lesson.** On Today, press `Enter`.
  - **Expected:** "Lesson 1 · Hello" opens on 你, and its recording plays. You see the pinyin, meanings, a moving stroke drawing, an example sentence, and "Say it, then compare".
- [ ] **B2. Keys.** Press `Space` for the next word. On the one after that, hold `Space` for two seconds.
  - **Expected:** holding the key moves on **one** word only, and the page doesn't scroll.
- [ ] **B3. Audio.** Press `R` once. Then press `R` twice, and then four times, as fast as you can.
  - **Expected:** each press restarts the same recording. You never hear two sounds at once, or the computer voice. No "TTS" label appears next to the speaker.
- [ ] **B4. Record yourself.** Click **● Record**, say the word, click **■ Stop**, then play **Reference** and **You**.
  - **Expected:** both play, each with its own waveform. Recording stops by itself after 4 seconds.
- [ ] **B5. Taiwan mode.** Keep going to 学生, then press `Esc`. In **Settings** → **Study**, set **Region** to "Taiwan". Go to **Today** and click the "New lesson" card.
  - **Expected:** you are back on the same word. 學生 is now large with 学生 small below it, and the pinyin is **xué shēng** (mainland: xué sheng). The voice doesn't change, because there are no Taiwan recordings yet.
- [ ] **B6. Back to Global.** Press `Esc`, set **Region** to "Global (simplified first)", and return to the lesson.
  - **Expected:** 学生 is large again, on the same step.
- [ ] **B7. Repeated character.** Go on to 谢谢.
  - **Expected:** one card for 谢, not two, although the word uses it twice.
- [ ] 🆕 **B8. Trace.** After the 9 words, 11 characters come up. On "Trace 你", watch the drawing, then click **Trace it** and draw each stroke.
  - **Expected:** a card beside the pad shows the pinyin, the meaning, the parts, and the word that teaches the character. The word is spoken when the character opens. Press `R` or click **Hear it again** while you are tracing: it plays again and your strokes stay.
  - **Expected:** your line follows the pointer without lag. A correct stroke snaps into place. After two misses on a stroke, the right one is shown.
- [ ] **B9. Undo.** Draw a stroke, then press `U`.
  - **Expected:** the last stroke is taken back and you can redraw it.
- [ ] **B10. Space after tracing.** Finish the character and press `Space` without clicking anything.
  - **Expected:** the next character opens. `Space` doesn't undo a stroke.

### C. Pause, quick check and sentences ⏳

- [ ] **C1. Timer.** Partway through the characters, press `Esc`.
  - **Expected:** Today shows "New lesson" as "In progress". The ring shows roughly your active minutes. It counts only while the window is in front and you used a key, the mouse or audio in the last 60 seconds, so it may be a little low.
- [ ] **C2. Resume.** Click the "New lesson" card.
  - **Expected:** you return to the same character. One you had only partly traced starts again.
- [ ] **C3. Miss one on purpose.** Finish the characters and the Grammar page. For 你, press `Space`, then `2` (**Got it**). Then type `ni1` and press `Enter`.
  - **Expected:** a bar slides up: "✕ Not quite". It is brown, never red. The box marks the tone as wrong and shows nǐ.
- [ ] **C4. Pause after an answer.** With that bar still showing, press `Esc`, then reopen the lesson.
  - **Expected:** you continue at **好**. You are not asked about 你 again.
- [ ] **C5. Pause while typing.** For 好, press `Space`, then `2`. Type one letter of the pinyin, press `Esc`, then reopen the lesson.
  - **Expected:** `Esc` pauses even from inside the box. 好 asks for its pinyin again, and the box is empty.
- [ ] **C6. Taiwan reading.** Answer the rest correctly: `2` for meanings, and pinyin with tone numbers, such as `lao3shi1`. For 学生, type `xue2sheng1`.
  - **Expected:** tone numbers turn into tone marks as you type. 学生 counts as correct, with "Taiwan reading — mainland: xué sheng".
- [ ] **C7. Sentences.** Do the four exercises: "Build the sentence" (number keys, then `Enter`), "Fill the blank" (`1`–`4`), "Translate into English" (type, `Enter`, then `1`–`3`), then one more build. 🆕 In a build, place the tiles with the **mouse** and then press `Enter`: it must check your answer. Get the fill-in wrong on purpose.
  - **Expected:** the right option gets ✓, yours gets ✕, and the bar says "It was …". The blank is filled in, the sentence plays, and **the four options don't move or change**.
- [ ] **C8. Finish.** Continue to the end.
  - **Expected:** a red seal and "Lesson 1 complete", "9 words are now in your reviews." The backup file's "Date modified" updates within a few seconds. **Write down the time:** most cards come due 10 minutes from now.
- [ ] **C9. Daily limit.** Click **Back to Today**.
  - **Expected:** "New lesson" says "✓ Done" and can't be clicked, because 9 new words is over the limit of 8. Set the limit to `20` and it can be clicked; set it back to `8` and it can't.
- [ ] **C10. Running ahead.** Open **Path**.
  - **Expected:** lesson 1 is "Completed" or "Has weak items", lesson 2 is "Available", and lesson 3 is "Locked". The daily limit doesn't block Path; that is intended. Don't start lesson 2.

### D. Review session ⏳

Start within a few minutes of finishing the lesson. Later, other cards come due and get in between.

- [ ] **D1. Listening.** On Today, click the "Reviews" card. Answer "Which word do you hear?" with `1`–`6`.
  - **Expected:** the word plays by itself, `R` repeats it, and the options stay put after you answer.
- [ ] **D2. The card you missed.** Keep going until 你 asks for pinyin. It comes due one minute after the lesson ends, so you may see "Short break" counting down first.
  - **Expected:** the card opens by itself when the countdown ends.
- [ ] **D3. The card comes back clean.** Type `ni1`, press `Enter`, and **leave the "Not quite" bar open for 70 seconds**. Then press `Space`.
  - **Expected:** the same card comes back with an **empty** box, the cursor in it, and no old feedback. You can type straight away.
- [ ] **D4. "I knew that".** Type `ni1` again and press `Enter`. Then press `O`.
  - **Expected:** the bar changes to "✓ Counted as known".
- [ ] **D5. It counts.** Press `Space`.
  - **Expected:** 你 does **not** come back after a minute. Its next showing is about 10 minutes away.
- [ ] **D6. Short break.** Answer any other cards until "Short break" appears. Look at the backup file.
  - **Expected:** a live countdown in seconds. The file's "Date modified" updates as the screen appears, before you leave it.
- [ ] **D7. Leave.** Press `Esc`.
  - **Expected:** Today opens, and "Reviews due" is 0 or very low.
- [ ] **D8. Writing.** Click the "Writing" card. Write one character cleanly, one with a wrong stroke, and one after pressing `H`.
  - **Expected:** "Perfect", then "1 stroke mistake", then "Hint used — counted as Again". `R` plays a recording, not the computer voice.

### E. Practice ⏳

- [ ] **E1. Single tones.** Open **Practice** → **Single tones**. Answer all 12 with `1`–`5`, with a few mistakes.
  - **Expected:** the syllable **doesn't change** when you answer. The tone mark appears, the right tone gets a green outline, and yours gets a brown one if it was wrong. After the last one you return to Practice.
- [ ] **E2. Tone pairs.** Open **Tone pairs** and type two digits for each word, such as `4` `5` for 谢谢.
  - **Expected:** the word stays the same while you type the second digit and after you answer.
- [ ] **E3. Make weak words.** Open **Start sentences** and put one "Build the sentence" in the wrong order. Press `Esc` and open **Practice**.
  - **Expected:** the "Weak spots" card counts at least one weak word.
- [ ] **E4. Weak spots.** Click **Start weak spots** and finish it.
  - **Expected:** 10 tone questions, then your weak words by pinyin and by listening. No question changes while you answer. Today then shows "Weak spots ✓ Done".
- [ ] **E5. Practice leaves reviews alone.** Open **Library**, pick a word you practised, and look at "Cards" and "History" before and after another drill.
  - **Expected:** nothing changes there.

### F. Data safety ⏳

- [ ] **F1. Reload.** Press `F5` on Today.
  - **Expected:** minutes, streak, due counts and the next lesson are the same (minutes may go up by one).
- [ ] **F2. Restart.** Close this Edge window and run the command from 1.3 again.
  - **Expected:** your progress is still there. If "Today's backup is waiting" appears, click **Settings** → **Data** → **Back up now** and allow access. You should see "Backup written."
- [ ] **F3. Export.** In **Settings** → **Data**, note the number in "Rebuild projections from … events", then click **Export**.
  - **Expected:** "Export downloaded." and a file named `hanzi-studio-export-YYYY-MM-DD.json.gz` (compressed JSON).
- [ ] **F4. Import into the same profile.** Click **Import…** and choose that file.
  - **Expected:** "Imported 0 new events." Nothing is counted twice.
- [ ] **F5. Import into an empty profile.** This is the real restore test. Open a second empty profile straight on Settings:

  ```powershell
  Start-Process msedge -ArgumentList "--user-data-dir=$env:USERPROFILE\hanzi-qa-edge-2","--no-first-run","http://localhost:5317/settings"
  ```

  Click **Import…**, choose the same file, then open **Today**.
  - **Expected:** "Imported N new events.", with N about the number from F3. Today, Path and Stats match the first profile. The backup folder isn't part of the file, so it says "Not chosen".
- [ ] **F6. Rebuild.** Back in the first profile, note the numbers on Today and Stats. Go to **Settings** → **Data** → **Rebuild**.
  - **Expected:** "Projections rebuilt." and all the numbers are the same.

### G. New in M14–M16 🆕

Use the test profile only: G1 marks all of HSK 1 as finished.

- [ ] **G1. Skip to HSK 2.** Press `F12` → **Console**, paste this line, press `Enter`, and wait for the page to reload:

  ```js
  localStorage.setItem('hs.dev', '1'); location.reload();
  ```

  Then paste this one:

  ```js
  await __hanzi.store.append(...__hanzi.content.lessons.filter((l) => l.stage === 1).map((l) => ({ type: 'lesson.complete', payload: { lessonId: l.id } })));
  ```

  Close the F12 panel.
- [ ] **G2. HSK 2 unlocks.** Open **Path** and scroll to HSK 2.
  - **Expected:** "0 / 92 lessons". Lesson 64, "You can do it", is "Available", and the rest are "Locked".
- [ ] **G3. An HSK 2 lesson.** Do lesson 64 from start to finish.
  - **Expected:** it works like an HSK 1 lesson. Every word and sentence has a recording: no "TTS" label anywhere.
- [ ] **G4. Plain meanings.** In **Library**, open 药, 当, 后 and 关.
  - **Expected:** "medicine", "to be; to work as", "back; behind" and "to close; to shut" come first. They used to start with "leaf of the iris", "ding dong", "empress" and "mountain pass".
- [ ] **G5. Twin words.** In **Library**, open 长 (zhǎng), click **Mark as known**, then look at its "Cards" list. In reviews, a card for 长, 得, 还 or 过 comes up sooner or later.
  - **Expected:** when it asks for the pinyin it also shows the meaning. When it asks for the meaning it also shows the pinyin.
- [ ] **G6. Zhuyin: hear and spell.** Open **Practice**. The "Zhuyin & 大千" card is unlocked. Do **Hear symbols**, then **Spell**.
  - **Expected:** 12 questions each. Number keys pick an answer, `R` replays, and the boxes on the card turn gold only after 10 right answers in a row for a symbol.
- [ ] **G7. Zhuyin: type.** Click **Type**. Type each word on your normal keyboard, using the map on screen. The space bar is the first tone. End with `Enter`.
  - **Expected:** it works with the Windows keyboard set to English **and** with a Chinese input method switched on. The key you press lights up.
- [ ] **G8. Taiwan tiles.** Set **Region** to "Taiwan" and open **Practice** → **Start sentences**.
  - **Expected:** the tiles and the four options are traditional, and a right order still counts as correct.
- [ ] **G9. Taiwan term first.** Still in Taiwan mode, open 打车 in **Library**.
  - **Expected:** 叫車 jiào chē is the large one, with "Mainland term" 打車 below it. Set **Region** back to "Global".
- [ ] **G10. Review log.** In **Settings** → **Data**, click **Export review log**.
  - **Expected:** a `.csv` file with one line per review.
- [ ] **G11. Licences.** Scroll to the bottom of **Settings** and open **Sources, licences and attributions**.
  - **Expected:** a readable table, and the links open.
- [ ] **G12. Offline app.** Stop `npm run dev`, then run `npm run build` and `npm run preview`. In the test profile, open `http://localhost:5317`, wait 10 seconds, press `Ctrl` + `C` in the PowerShell window, and reload the page.
  - **Expected:** the app still opens, and lessons still work. Recordings need their pack from **Settings** → **Audio**.
- [ ] **G13. Restore drill (needed for v1.0).** Do F5 again, but import yesterday's `hanzi-studio-YYYY-MM-DD.json.gz` from your **backup folder** instead of an export.
  - **Expected:** Today, Path and Stats match what they were when that backup was written.
- [ ] **G14. HSK 3 words.** In **Library**, choose "HSK 3".
  - **Expected:** 961 words, such as 把, 比较 and 环境. Their pages have meanings, stroke drawings and sound.

### H. New in v2-M1: HSK 3 lessons 🆕

Branch `v2-m1-hsk3-lessons` (or `main` once its PR is merged). Use the test profile only: H1 marks HSK 1 and 2 as finished.

- [ ] **H1. Skip to HSK 3.** With `hs.dev` on (G1), paste this in the **Console** and press `Enter`:

  ```js
  await __hanzi.store.append(...__hanzi.content.lessons.filter((l) => l.stage < 3).map((l) => ({ type: 'lesson.complete', payload: { lessonId: l.id } })));
  ```
- [ ] **H2. HSK 3 unlocks.** Open **Path** and scroll to HSK 3.
  - **Expected:** "0 / 118 lessons". Lesson 156, "Let's start", is "Available", and the rest are "Locked".
- [ ] **H3. An HSK 3 lesson.** Do lesson 156 from start to finish.
  - **Expected:** it works like an HSK 2 lesson, with a grammar note on how long something lasts (等了他半个小时). Every word and sentence has a recording.
- [ ] **H4. Grammar notes.** In **Library**, open 把, 被 and 除了, then go to their lessons (159, 160 and 162) from Path.
  - **Expected:** each lesson has one grammar note with a pattern and two or three examples.
- [ ] **H5. Taiwan terms.** Set **Region** to "Taiwan" and open 空调, 互联网 and 身份证 in **Library**.
  - **Expected:** 冷氣, 網際網路 and 身分證 come first. 关系 shows the Taiwan reading guānxì. Set **Region** back to "Global".
- [ ] **H6. HSK 3 audio pack.** In **Settings** → **Audio**, the pack is called "HSK 3 words and sentences". Download it.
  - **Expected:** it finishes, and HSK 3 sentences play with no network.
- [ ] **H7. Read 30 sentences.** In **Library**, open any 30 HSK 3 words and read their example sentences.
  - **Expected:** the Chinese sounds natural and the English matches it. Note anything odd in section 4 with the lesson number.

## 3. Checks only a person can do ⏳

The automated tests never hear audio, hold a pen or judge how text looks.

### 3.1 Audio

Open `http://localhost:5317/dev/audio`. It lists every clip, with a ▶ button, its source and a **flag** box. `audio-cmn` is a human recording; `kokoro` is a computer-made one and needs the closest listening.

- [ ] 🆕 **HSK 2 sentences:** there are 1,508 new computer-made sentences that nobody has listened to. Spend 10 minutes on them, and flag anything odd.
- [ ] **Clarity:** play about 30 words and 20 sentences. No clipped starts or ends, clicks or hiss.
- [ ] **Tones:** the sound matches the pinyin on the row. Listen most carefully to:
  - similar sounds, such as 是 / 十 / 四
  - words ending in a neutral tone, such as 妈妈 and 谢谢
  - two third tones together, such as 你好 in a sentence, which should sound like ní hǎo
  - 不 before a fourth tone, as in 不是, which should sound like bú shì
- [ ] **Volume:** going from human to computer clips, and from words to sentences, you never reach for the volume.
- [ ] **Speed:** the sentences sound natural and you can follow them.
- [ ] **Save your flags:** tick **flag** on each bad clip, then click **Export flags → content/reports/audio-flags.json**. The file lands in Downloads; move it to `content/reports/`. Do this before cleaning up, because the flags live in the test profile.

### 3.2 Writing by mouse and pen

Use **Practice** → **Free writing**, with both **Trace** and **From memory**.

- [ ] **Pen detected:** press `F12` → **Console**, reload the page, and draw one stroke. Expected with a pen: `[writing] pointerType: pen`. If it says `mouse`, turn on "Use Windows Ink" in Wacom Tablet Properties → Mapping.
- [ ] **Smoothness:** fast strokes have no gaps, jumps or visible delay.
- [ ] **Pen side effects:** no right-click menu, page scrolling or text selection while drawing.
- [ ] **Fair marking:** normal handwriting passes, and a clearly wrong direction or shape fails. Try a simple character (人), a medium one (你) and a hard one (谢).
- [ ] **Leniency:** try **Settings** → **Writing leniency** at 0.8 and 1.5. The difference should be noticeable. Note the value that suits you.
- [ ] 🆕 **Pad position:** when you trace, the pad is now left of centre, to make room for the card. Check that this suits your tablet.
- [ ] **Comfort:** after 10 characters, the size and position still feel fine with your tablet.

### 3.3 Text and colour

- [ ] **Sizes:** look at Today, a lesson, a review and Stats at about 1280, 1440 and 1920 px wide, and at 125% zoom (`Ctrl` `+`). Nothing overlaps or is cut off. At 125%, sideways scrolling is expected if less than 1280 px is left.
- [ ] **Characters:** dense ones such as 谢 and 學 are sharp and readable at both large and small sizes, including on the Path page.
- [ ] **Traditional:** in Taiwan mode, traditional characters use the same style of font, with no odd replacements or empty boxes.
- [ ] **Contrast:** small grey text (key hints, card notes) is easy to read. Gold is used only for lines and shapes, never for text.
- [ ] **Tone colours:** you can tell the five apart, and the tone marks work without the colours (**Settings** → **Tone colours** off).
- [ ] **Right and wrong:** green ✓ and brown ✕ are easy to tell apart, and red never means "wrong".

`http://localhost:5317/dev/styleguide` shows the colours and components on one page.

### 3.4 Clean up

Export your audio flags first. Then close both test windows, press `Ctrl+C` in the `npm run dev` window, and delete the test profiles. This permanently removes their test progress:

```powershell
Remove-Item -Recurse -Force "$env:USERPROFILE\hanzi-qa-edge","$env:USERPROFILE\hanzi-qa-edge-2"
```

Your normal Edge profile isn't touched.

## 4. Bug log

Copy this block for each problem and paste it below. Short notes are fine.

```markdown
### BUG-01: <one-line summary>
- Step: <e.g. D3, or "free use">
- Screen: <Today / Lesson / Reviews / Practice / Settings / …>
- Word or character: <if it matters>
- What I did:
- Expected:
- What happened:
- Every time? <yes / sometimes / once>
- Input: <mouse / pen / keyboard>; window width: <px>
- Console error or screenshot: <paste, file name or "none">
- How bad: <blocks studying / annoying / cosmetic>
```

### Found while testing
- **Done in M16, please test in B8:** In tracing, i found out how plain and non-engaging the tracing part is. I think I would like to add cards like meaning and all of that beside the characters, as well as a tts that triggers when i go to a specific character to trace, then an option to hear that tts again while i am in the process of tracing, you know just for retention and all.
- **Done: see the markers at the top:** i was only able to accomplish the testing to about part b, so add to this document whenever there are new implementations that are going to be tested again with markers as new, as well as tje ones i have not tested yet. 
