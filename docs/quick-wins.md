# Quick wins and lesson matching (decided 8 Dec, Umid)

Replaces the guessed cap → lesson mapping in `src/features/explain/cap-lessons.ts`, which sent students to wrong lessons
(e.g. a language cap in Part 1.2 → "Rasm skeleti"). Approved Uzbek text: `src/features/explain/quick-win-copy.ts`.

## What the student gets

Two things for every scored part, never mixed:

- **Tezkor yutuq (quick win):** a mistake about what the exam requires, fixable in minutes. It shows Umid's approved
  sentence for that mistake plus the student's own quote.
- **Dars (lesson):** what to study longer term. There is always one (see "Lesson rule").

### Full mock page

- **One quick win:** the one with the biggest point gain from any part. Tie: structure before language, then exam order.
- **One lesson:** for the part furthest below its target band.
- The two are chosen separately and each card names its part ("Part 3 · Tezkor yutuq", "Part 1.2 · Dars").
- Under them, `QUICK_WIN_UI.more` with the count of the other quick wins. In "To'rtta qismingiz", each part shows its
  quick-win count.

### Part page

- Up to **3** quick wins, biggest point gain first. When none: `QUICK_WIN_UI.none`.
- Up to **2** lessons.
- Keep "Nega X, Y emas?" and the ladder, with these fixes:
  - No "3 ta savoldan 3 tasiga javob berdingiz" contradiction: when every question was answered but the questions cap
    still holds (e.g. an answer cut off), show the matching quick win (`QW-12-CUT`, `QW-2-NOQ3TIME`…) instead.
  - "X → Y mumkin" only when a quick-fixable cap holds the band, never for language alone.
  - "Yaxshi chiqqan joylar": show only the student's quotes, not the English explanation lines, until those are in Uzbek.

## Detection: deterministic first, one AI call for the rest

1. **From data the scoring already has (no AI cost):**
   - Part 2 missed question: on-topic per question.
   - Part 3 sides: `scoring.sides`, below 2 on a side → `QW-3-SIDES` with {for}/{against}.
   - Part 3 prompt reading: `dependence`.
2. **One extra Gemini call per scored part, text only, low thinking**, after the evaluation. Input: the part, its
   questions or points, the transcript, per-question timing when stored, and the scoring JSON. Output (JSON schema,
   closed lists only):
   - `quickWins: { id: QuickWinId (this part's only), quote: string (verbatim from the transcript, ≤ 120 chars), question?: number }[]`
   - `weaknesses: ("grammar_range" | "vocabulary" | "fluency" | "cohesion")[]`
   - The model never writes Uzbek and never picks a lesson.
3. Store the result next to the attempt (additive migration only). Log its cost like every AI call. It counts against
   the usage limits and the daily budget. If it fails or is refused, the part shows no quick wins and the result page
   still works.
4. A backfill script runs the detector on the existing full mocks, so Umid can check them in Tekshiruv.

## Lesson rule (never a wrong lesson)

Each lesson declares what it fixes (`fixes: (QuickWinId | Weakness)[]`). For a part:

1. **The student hasn't finished that part's course:** the first unfinished lesson of the part, with `lessonFull`.
2. **Finished, and a lesson declares the student's quick win or weakness:** that lesson, with `lessonExact`.
3. **Finished, no exact match:** the part's practice lesson, with `lessonPractice`.

Remove the old fallbacks (`LESSON[part].questions ?? "part-2-lesson-2"`).

### Lesson labels (checked against the lessons' content, 8 Dec)

| Part | Lesson | Fixes (draft) |
|---|---|---|
| 1.1 | 2-dars Javob formulasi | QW-11-NOREASON, QW-11-SHORT, QW-11-OFFQ, QW-2-MISSQ |
| 1.1 | 3-dars 5 ta kuchli tuzilma | grammar_range |
| 1.2 | 2-dars Rasm skeleti | QW-12-NOCOMPARE, QW-2-MISSQ for Q1 |
| 1.2 | 3-dars Uchta savol turi | QW-12-FOLLOWSHORT, QW-2-MISSQ for the follow-ups |
| 1.2 | 5-dars Imtihon kuni qoidalari | QW-12-CUT |
| 2 | 1-dars Uchta savol | QW-2-MISSQ when the question is unknown |
| 2 | 2 / 4 / 5-dars | QW-2-MISSQ for Q1 / Q2 / Q3 (the lesson that teaches that question) |
| 2 | 3-dars Javob o’rtasi | grammar_range, vocabulary |
| 2 | 5-dars 3-savol formulasi | QW-2-Q3STORY |
| 2 | 8-dars Imtihon kuni qoidalari | QW-2-NOQ3TIME |
| 3 | 1-dars Ikki sir | QW-3-READ, QW-3-SIDES |
| 3 | 2-dars Skelet (2a / 2b) | QW-3-NOLINKERS, cohesion (both); QW-3-NOOPINION (2b only) |
| 3 | 3-dars Fikrni kengaytirish | QW-3-READ |

The practice lessons are: 1.1 6-dars, 1.2 6-dars, Part 2 7-dars (Mashq), Part 3 6-dars.

Weaknesses no lesson declares fall to the part's practice lesson. Open (Umid): the quick-win copy names "For example" (1.1),
Firstly/Secondly/However/Moreover and "In my opinion" (Part 3), as in Umid's class; the app's lessons teach answer + detail +
reason, On the one hand / What's more, and "Taking everything into account, I believe". One of the two is aligned to the other.

## Release

Behind `EXPLAIN_V2` (owner and `?mock=1` only). Tekshiruv gets a third question, "Tezkor yutuq to’g’rimi?", next to
"Baho" and "Dars". Students see it only after Umid approves about 20 real cases.

## Tests

- The detector parses, drops unknown ids, and keeps only verbatim quotes.
- A failed detector call means no quick wins and an unbroken page.
- The mock page shows 1 quick win and 1 lesson, picked separately.
- The part page shows at most 3 quick wins and 2 lessons, and `none` when there are none.
- The lesson rule covers all three cases, and no fallback ever reaches another part's lesson.
- No "3 ta savoldan 3 tasiga" contradiction.
