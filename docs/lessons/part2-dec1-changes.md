# Part 2 lesson changes (decided by Umid, 1 Dec 2026)

Spec for the Claude Code chat that builds them. Uzbek text below is approved; copy it word for word.

## 1. Remove every warm-up

Umid: the 20-second cue-word warm-ups are useless. Remove them from the lessons:

- `part2-lesson-3a.ts` screen `l3a-warmup`
- `part2-lesson-4.ts` screen `l4-warmup`
- `part2-lesson-5.ts` screen `l5-warmup`
- `part2-lesson-6.ts` screen `l6-warmup`

Also remove what only served them: the "extra review" mark that a later warm-up used (LessonPlayer, after round 3). Keep
the `WarmUp` component only if something else still uses it; otherwise delete it, its `warmup` item kind and
`WARMUP_*` constants. Update the doc comments that mention a warm-up, `lesson-flow.test.ts`, `lessons-6-8.test.ts`,
`e2e/lessons-3-5.spec.ts` and `e2e/lessons-6-8.spec.ts`. No lesson may start with a warm-up.

## 2. Remove the join round in lesson 3b

Remove screen `l3b-join` (round 4, the whole MIDDLE from cue words). Same reason as the warm-ups. Lesson 3b goes from
round 3 straight to `l3b-done`. Update the 3b doc comment and the tests/e2e that expect the join round.

## 3. Rounds get harder each time (UX audit item 26)

Today round 2 hides whole words and round 3 shows the first letter of every word, so round 3 is easier than round 2.
New order in every chunk lesson (START, 3a, 3b, END) and in Part 3:

1. Round 1: the full text, read aloud.
2. Round 2: **every** word shows only its first letter (keep the first-letter rules of UX audit item 17: 1–3-letter
   words, th/sh/ch/wh/ph, numbers and the student's own slot words show in full).
3. Round 3: the words fully hidden (invisible letters keeping the real word width, underline under each hidden word,
   UX audit item 15). The student's own slot words still show.

Messages, in order (replace the current ones):

- Round 2 intro: "Zo’r, 1-bosqich tayyor! Endi so’zlarning faqat bosh harflari qoldi. Xotiradan aytib ko’ring."
- After round 2 passes: "Ajoyib! Oxirgi bosqich qoldi: so’zlar butunlay yashiriladi."
- Round 3 intro: "✓ 2-bosqich tayyor!" then "Oxirgi bosqich: so’zlar butunlay yashirin. Shundan keyin struktura sizniki."
- Round 1 warning (`ROUND_1_MSG`): keep, but "ba’zi so’zlar yashiriladi" stays true.

## 4. Lesson times

The map (`map.ts`) still says 5 minutes for lessons 2–4, while lesson 0's roadmap already says 10–15 / 20–25 / 10–15.
Measured estimate with the warm-ups and join round removed:

| Lesson | Map `minutes` | Lesson 0 roadmap line |
| --- | --- | --- |
| 0 | 2 | (no line) |
| 1 | 3 | 1-dars (3 daqiqa) — unchanged |
| 2 | 12 | 2-dars (10–15 daqiqa) — unchanged |
| 3a | 10 | 3-dars (20 daqiqa, 2 qism) |
| 3b | 10 | (same line) |
| 4 | 12 | 4-dars (10–15 daqiqa) — unchanged |
| 5 | 4 | 5-dars (4 daqiqa) |
| 6 | — | unchanged (cards vary) |
| 7 | 5 | 7-dars (5 daqiqa) — unchanged |
| 8 | 5 | see section 5 |

`REMAINING_LESSON_MINUTES` stays 60.

## 5. Lesson 8 becomes a free final test (no AI scoring)

Lessons are free for the first users, so the last lesson costs nothing:

- No scored attempt. One exam-style answer on a card the student has not practised (1 min prep that starts only on tap,
  2 min speaking), checked by the free checks only (time; Q3 formula words "people / because / for example"; the
  student's self-check for Q1 and Q2), shown next to the student's first full answer in lesson 6.
- Title: "Yakuniy sinov". Lesson 0 roadmap line: "8-dars (5 daqiqa) — **Yakuniy sinov**. Hammasini imtihondagidek bir
  marta sinab ko’rasiz."
- One line under the result: "Bu tekshiruv javobingiz strukturasini ko’radi. Grammatika va lug’atingizni baholamaydi."
- Last screen: black "Bosh sahifaga"; small grey link "To’liq baho olish: Part 2 mock" (opens the mock; with no credits,
  the paywall).
- Nothing calls the AI from any lesson. Later, when paid plans exist, package holders will get the scored version (one
  part credit).

## 6. Example students: always Sherbek and Dilnoza (Umid, 1 Dec)

Every lesson in every part uses the same two example students: **Sherbek** (boy) and **Dilnoza** (girl). In Part 2:
rename Jasur → Sherbek (lesson 1) and Aziz → Sherbek (lesson 2's example student, `AZIZ` and its uses). Dilnoza stays.
Update tests and e2e text that mention the old names.

## 7. No milestone claim the student hasn't just shown (Umid, 1 Dec)

Milestone messages that say "you can now…" appear only if the check just before them was passed. Otherwise the
milestone shows the honest message below and a grey "Yana urinish" button that goes back to the last speaking step or
round. The lesson still continues (never blocks).

| Lesson end | Shown when passed | Condition |
| --- | --- | --- |
| 2 (`l2-done`) | current text ("…istalgan Part 2 mavzusini ishonch bilan boshlay olasiz…") | round 3 of the START done with no peek |
| 3b (`l3b-done`) | current text ("Eng muhim qism tayyor!…") | round 3 of 3b done with no peek |
| 4 (lesson complete) | current text ("Hikoyangiz to’liq tayyor!…") | round 3 of the END and the flip drill passed |
| 5 (5.4) | current text ("Javobingiz to’liq: 2 daqiqa.") | the Q3 check in 5.3 had all three steps |
| 6 (6.11) | current text | every card in the ladder was spoken (not skipped) |

Honest message when not passed (Uzbek, final): "Asosini o’rgandingiz. Hali to’liq chiqmadi, bu normal holat: yana bir
marta urinib ko’ring yoki keyingi darslarda mashq qilamiz."

## 8. Spotting tasks with several questions adapt

If a student gets half or fewer right in a multi-question spotting task, show a one-card rule and a second, new set
(never a third, never blocks). In Part 2 this applies only where a lesson has a set of several spotting questions.
