# Overnight report — 2026-12-13

v1 is finished in code: M14, M15 and M16 are built, reviewed, tested and pushed. The first slice of v2 is too: the HSK 3 word list. **The pull requests are not open yet**, and **v1.0.0 is not tagged**. Both need you (§2 and §6).

## 1. What was built

| Milestone | Result |
|---|---|
| **M14** HSK 2 | 92 lessons, all 754 words, 50 grammar points, 1,508 sentences with audio. Path unlocks HSK 2 after HSK 1. |
| **M15** Zhuyin & 大千 | Hear, spell and type drills, a score per symbol, and a completion mark. |
| **M16** Hardening | Every speed budget met, accessibility clean, offline and restore tests, Licences page, review-log export. |
| **v2-M1, part 1** | 961 HSK 3 words and 301 characters with audio, searchable in the Library. No lessons yet. |

Two things you wrote in `LIVE_TESTING.md` are done: the **tracing card with audio**, and the 🆕 / ⏳ **markers** for what to test next.

## 2. Open the pull requests

`gh` isn't installed on this PC, and GitHub isn't signed in in the app's browser. I didn't take your saved git login to work around that. Each link opens GitHub's form with the title and description filled in. Open them in order, and merge in order.

1. [M14: HSK 2 content](https://github.com/yncyng/hanzi-studio/compare/main...m14-hsk2-content?quick_pull=1&title=M14%3A%20HSK%202%20content&body=Adds%20all%20of%20HSK%202%2C%20so%20Path%20unlocks%20it%20once%20HSK%201%20is%20complete.%0A%0A**Base%3A**%20%60main%60.%20Merge%20this%20one%20first%3B%20M15%20and%20M16%20are%20stacked%20on%20it.%0A%0A%23%23%20Changes%0A-%2092%20lessons%20with%20all%20754%20words%2C%2050%20grammar%20points%20and%201%2C508%20sentences%2C%20each%20with%20audio%20%280%20clips%20missing%29.%0A-%20%60authored%2Fmeanings.yaml%60%3A%20learner%20glosses%20replace%20CC-CEDICT's%20list%20where%20its%20first%20sense%20misleads%20%28%E8%8D%AF%20%22leaf%20of%20the%20iris%22%2C%20%E5%90%8E%20%22empress%22%29.%20Covers%20HSK%201%20too.%0A-%20The%20convert%20stage%20now%20checks%20each%20word's%20own%20traditional%20form.%20It%20found%2011%20wrong%20conversions%20%28%E8%A1%A3%E6%9C%8D%E5%B9%B9%E4%BA%86%29%2C%204%20of%20them%20in%20HSK%201.%20All%20fixed.%0A-%20Cards%20for%20words%20with%20a%20twin%20%28%E9%95%BF%20ch%C3%A1ng%20%2F%20zh%C7%8Eng%29%20show%20a%20cue%2C%20so%20you%20know%20which%20one%20is%20asked.%0A-%2025%20more%20Taiwan%20terms%20than%20before%2C%20and%2036%20more%20Taiwan%20readings.%0A%0A%23%23%20SPEC%20changes%0A%C2%A74.2%20real%20lesson%20counts%20%C2%B7%20%C2%A76.3%20%60word-reading%60%20%2F%20%60word-listen%60%20%C2%B7%20%C2%A711.3%20homograph%20cue%20%C2%B7%20%C2%A715.1%20glosses%20and%20the%20word-form%20check.%0A%0A%23%23%20Verified%20locally%0Atypecheck%2C%20lint%2C%20128%20unit%20tests%2C%2016%20e2e%2C%20ruff%2C%2033%20pytest%2C%20and%20%60pipeline%20all%60%20reproduces%20the%20committed%20files.%0A%0A%23%23%20Not%20verified%0ANobody%20has%20listened%20to%20the%20new%20clips%2C%20and%20only%20Claude%20has%20read%20the%20sentences.%20ROADMAP%20M14%20asks%20for%20a%20skim%20and%20a%2030-sentence%20sample.%0A%0A%F0%9F%A4%96%20Generated%20with%20%5BClaude%20Code%5D%28https%3A%2F%2Fclaude.com%2Fclaude-code%29)
2. [M15: zhuyin & 大千 module](https://github.com/yncyng/hanzi-studio/compare/m14-hsk2-content...m15-zhuyin?quick_pull=1&title=M15%3A%20zhuyin%20%26%20%E5%A4%A7%E5%8D%83%20module&body=The%20optional%20zhuyin%20module%20%28SPEC%20%C2%A712.4%29%2C%20unlocked%20after%20HSK%201.%0A%0A**Base%3A**%20%60m14-hsk2-content%60.%20Change%20it%20to%20%60main%60%20after%20M14%20is%20merged.%0A%0A%23%23%20Changes%0A-%20Three%20drills%3A%20hear%20a%20symbol%2C%20spell%20a%20syllable%2C%20type%20a%20word%20on%20the%20%E5%A4%A7%E5%8D%83%20layout.%20Typing%20reads%20physical%20keys%2C%20so%20no%20input%20method%20is%20needed.%0A-%20Every%20symbol%20keeps%20its%20last%2010%20answers.%20%22Above%2090%25%22%20of%2010%20means%20all%2010%20right.%20The%20module%20is%20complete%20at%2037%20of%2037.%0A-%20Drills%20aim%20at%20the%20symbols%20with%20the%20fewest%20right%20answers.%20Nothing%20here%20touches%20FSRS.%0A-%20**Bug%20fixed%3A**%20after%20placing%20a%20sentence%20tile%20with%20the%20mouse%2C%20%60Enter%60%20did%20nothing%2C%20because%20the%20focus%20stayed%20on%20the%20disabled%20tile.%0A%0A%23%23%20SPEC%20changes%0A%C2%A76.3%20%60symbols%60%20on%20practice%20attempts%20and%20%60Z%E3%84%85%60%20score%20keys%20%C2%B7%20%C2%A712.4%20tone%20marks%20are%20scored%20but%20don't%20count%20towards%20completion.%0A%0A%23%23%20Verified%20locally%0Atypecheck%2C%20lint%2C%20134%20unit%20tests%20%28including%20the%20key%20map%20against%20the%20standard%20layout%29%2C%2017%20e2e%2C%20ruff%2C%20pytest%2C%20pipeline.%0A%0A%F0%9F%A4%96%20Generated%20with%20%5BClaude%20Code%5D%28https%3A%2F%2Fclaude.com%2Fclaude-code%29)
3. [M16: v1 hardening and release checks](https://github.com/yncyng/hanzi-studio/compare/m15-zhuyin...m16-hardening?quick_pull=1&title=M16%3A%20v1%20hardening%20and%20release%20checks&body=Makes%20v1%20ready%20to%20tag.%0A%0A**Base%3A**%20%60m15-zhuyin%60.%20Change%20it%20to%20%60main%60%20after%20M15%20is%20merged.%0A%0A%23%23%20Changes%0A-%20**Speed%3A**%20saving%20a%20review%20takes%20about%205%20ms%20with%20the%20full%20deck%20%28was%2035%29.%20Rebuilding%20100k%20events%20takes%202.8%20s%20%28was%2027%20s%3B%20budget%205%20s%29.%0A-%20**Checks%3A**%20axe%20on%2020%20routes%2C%20offline%20use%2C%20the%20restore%20drill%2C%20first%20load%20%280.4%20s%3B%20budget%202%20s%29%20and%20card%20changes%20%2814%20ms%3B%20budget%2050%20ms%29.%0A-%20**Tracing%3A**%20a%20card%20shows%20the%20meaning%2C%20parts%20and%20word%2C%20and%20the%20word%20plays%20on%20opening%20and%20on%20%60R%60.%20Requested%20in%20LIVE_TESTING.md.%0A-%20**Taiwan%20mode%3A**%20traditional%20sentence%20tiles%2C%20and%20the%20Taiwan%20term%20first%20%28known%20gaps%20K1%20and%20K2%29.%0A-%20**Settings%3A**%20a%20Licences%20page%2C%20and%20a%20review-log%20CSV%20for%20the%20FSRS%20optimiser.%0A-%20README%20with%20daily%20use%2C%20final%20LICENSES.md%2C%20Arphic%20licence%20shipped%20with%20the%20stroke%20data%2C%20and%20the%20v1%20docs%20checkpoint.%0A%0A%23%23%20SPEC%20changes%0A%C2%A79.1%20and%20%C2%A710%20the%20tracing%20card%20%28the%20pad%20is%20no%20longer%20centred%29%20%C2%B7%20%C2%A712.1%20where%20the%20Taiwan%20term%20leads%20%C2%B7%20%C2%A716.2%20the%20review%20log.%0A%0A%23%23%20Verified%20locally%0Atypecheck%2C%20lint%2C%20137%20unit%20tests%2C%2024%20e2e%2C%20ruff%2C%20pytest%2C%20pipeline.%0A%0A%23%23%20Before%20tagging%20v1.0.0%0AYour%20restore%20drill%20on%20the%20real%20PC%20%28LIVE_TESTING.md%20G13%29%20and%20the%20manual%20checks%20in%20section%203.%0A%0A%F0%9F%A4%96%20Generated%20with%20%5BClaude%20Code%5D%28https%3A%2F%2Fclaude.com%2Fclaude-code%29)
4. [v2-M1 (part 1): HSK 3 words and characters](https://github.com/yncyng/hanzi-studio/compare/m16-hardening...v2-m1-hsk3-words?quick_pull=1&title=v2-M1%20(part%201)%3A%20HSK%203%20words%20and%20characters&body=The%20first%20slice%20of%20v2-M1%3A%20the%20HSK%203%20word%20list%2C%20without%20lessons%20yet.%20HSK%202%20was%20added%20the%20same%20way%20%28words%20in%20M2%2C%20lessons%20in%20M14%29.%0A%0A**Base%3A**%20%60m16-hardening%60.%20Change%20it%20to%20%60main%60%20after%20M16%20is%20merged.%0A%0A%23%23%20Changes%0A-%20961%20words%20and%20301%20characters%2C%20with%20glosses%2C%20traditional%20forms%2C%20stroke%20data%20and%20audio%20%280%20clips%20missing%29.%20The%20handwriting%20list%20is%20now%20complete%20at%20300.%0A-%20You%20can%20search%20them%20in%20the%20Library.%20Path%20says%20the%20lessons%20are%20being%20written.%0A-%20%60hsk1.json%60%20and%20%60hsk2.json%60%20are%20unchanged%2C%20byte%20for%20byte.%0A-%208%20readings%20that%20are%20official%20at%20level%203%20%28%E8%A1%8C%20h%C3%A1ng%2C%20%E9%87%8D%20ch%C3%B3ng%29%20become%20their%20own%20words.%20In%20authored%20files%20a%20bare%20word%20means%20its%20lowest-level%20reading.%0A-%20%22Words%20learned%22%20totals%20count%20only%20words%20that%20a%20lesson%20teaches.%0A%0A%23%23%20Verified%20locally%0Atypecheck%2C%20lint%2C%20137%20unit%20tests%2C%2024%20e2e%2C%20ruff%2C%2034%20pytest%2C%20pipeline.%0A%0A%F0%9F%A4%96%20Generated%20with%20%5BClaude%20Code%5D%28https%3A%2F%2Fclaude.com%2Fclaude-code%29)

CI starts when a pull request opens, so **CI has not run on any of this yet**.

## 3. Problems found and fixed

**Already in the app before tonight:**

| Problem | Effect | Fixed in |
|---|---|---|
| Many words showed a wrong first meaning | 药 was "leaf of the iris", 后 "empress", 关 "mountain pass". The writing prompt used it alone. | M14 |
| Cards for words with a twin gave no clue | 还 could be hái or huán, and a right answer could count as wrong. | M14 |
| Wrong traditional characters in sentences | 衣服幹了, 商場里, 開啟門. The old check couldn't see them. | M14 |
| `Enter` did nothing after placing a tile with the mouse | You had to click **Check**. | M15 |
| Rebuilding 100k events took 27 s | The budget is 5 s; now 2.8 s. | M16 |
| Taiwan mode showed mainland zhuyin under a Taiwan reading | Wrong zhuyin on lesson cards. | M16 |
| Writing prompts could use a word you hadn't learned | They picked the most common word, which could come much later. | M16 |
| The Stats test failed between 00:00 and 04:00 | Test only. The app was right: the study day starts at 04:00. | M14 |

**In tonight's own work, found by tests or review:** 12 HSK 2 sentences with wrong traditional characters, 2 weak sentences, quotation marks that broke the audio stage, and accessibility problems on the full-screen pages (no heading, a progress bar outside any landmark, unnamed answer areas).

## 4. Test status

| Check | M14 | M15 | M16 | v2-M1 part 1 |
|---|---|---|---|---|
| typecheck, lint | pass | pass | pass | pass |
| Unit tests (Vitest) | 128 | 134 | 137 | 137 |
| End-to-end (Playwright) | 16 | 17 | 24 | 24 |
| ruff, pytest | 33 | 33 | 33 | 34 |
| Pipeline gives identical files | pass | pass | pass | pass |
| CI on GitHub | not run | not run | not run | not run |

| Budget (SPEC §19) | Limit | Measured |
|---|---|---|
| First load | 2 s | 0.4 s |
| Card change, full deck | 50 ms | 14 ms |
| Rebuild of 100k events | 5 s | 2.8 s |

On CI the rebuild test allows 10 s, because those machines are slower than your PC.

## 5. Choices worth checking

- **92 lessons, not ~94.** All 754 words fit, at 7–9 a lesson.
- **The pad sits left of centre when tracing**, to make room for the card. `SPEC.md` §10 said "centred", so I updated it.
- **Zhuyin mastery is 10 right out of 10.** The spec says "above 90% over the last 10", and 9 of 10 is exactly 90%.
- **In Taiwan mode, a card's question keeps the mainland word** (打車, not 叫車), because its reading and recording belong to that word.
- **Glosses are mine.** 261 words have hand-written meanings in `content/authored/meanings.yaml`.

## 6. What only you can do

1. Open and merge the pull requests (§2).
2. Skim the HSK 2 plan and about 30 sentences: `content/authored/lessons/hsk2.yaml` and `content/authored/sentences/hsk2/`.
3. Listen to some HSK 2 clips. **Nobody has heard them.**
4. Do the restore drill (`LIVE_TESTING.md` G13), then tag `v1.0.0`.

### v1 success criteria (SPEC §2)

| # | Criterion | State |
|---|---|---|
| 1 | Study HSK 1–2 end to end | Met |
| 2 | The plan fits in 75–105 minutes | Simulated only (peak 242 reviews a day); needs your real use |
| 3 | Retention of at least 85% | Needs your real reviews; Stats shows it |
| 4 | No progress lost | Automated drill passes; your drill is pending |
| 5 | Every asset in `LICENSES.md` | Met |

## 7. Left open

- **v2-M1 is not finished:** about 120 HSK 3 lessons, their grammar, sentences and sentence audio are next. I stopped here because half-written lessons can't pass the validator. `HANDOFF.md` §4 has the prompt to continue.
- `shortcut:` markers: the font path in `app/index.html`, and one extra idle tick (5 s at most) in `domain/progress/activity.ts`.
- No Must-fix or Should-fix review finding is open.
