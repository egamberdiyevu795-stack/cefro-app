# CEFRO Part 2 lesson "Ko’prik topish" — all screens (approved by Umid, 2 Dec 2026)

Source of truth: the Claude Doc "CEFRO Part 2 lesson 6: Ko’prik topish (all screens)". Copy every Uzbek string word for word.

**Conventions:** Xabarlar = Uzbek chat bubbles, at most 3 before an action. English = what the student hears or says. Tugma = the one black button; (grey) = secondary; *link* = small text link. Feedback: soft green + ✓, amber line + !, never red. *Izoh* = notes for the builder, not shown. Every task card is shown in full. Example students: Sherbek and Dilnoza. Speaker button on every higher-level phrase (browser voice). Timers start only on tap. No AI calls.

**Place in Part 2:** after lesson 5 (3-savol formulasi), before the practice. New step id `part-2-lesson-bridge` (existing step ids don't change). Map labels become: 6-dars Ko’prik topish (~10 min) · 7-dars Mashq (`part-2-lesson-6`) · 8-dars Imtihon kuni qoidalari (`part-2-lesson-7`) · 9-dars Yakuniy sinov (`part-2-lesson-8`). Update lesson 0's roadmap the same way.

**What a bridge is (unchanged):** the START's Q1 sentence + one END line before the closing. The MIDDLE never changes. In code: `CardFit.q1` + `CardFit.endBridge` (+ `closing`).

**Tradition END line (approved 2 Dec), replaces the current `endBridge` of `b2-part2-a-tradition` in `src/domain/part2/answer.ts`:**
"That evening, my whole family celebrated my result together at a big dinner, and what I enjoy most is that everyone feels proud of each other."

---

## 6.1 · Why some topics need a bridge (~1 min)

**Xabarlar:**
1. Hozirgacha hikoyangiz ko’p mavzularga mos keldi. Lekin ba’zi mavzular boshqacha: masalan, “sir”, “kelishmovchilik” yoki “kechirish”.
2. *Card:* Describe a time when you shared a secret with someone. · Who did you share it with? · Why did you decide to tell them? · How did you feel after sharing it? · And explain whether you think it’s important to keep secrets.
3. Bunday mavzularda ham hikoyangiz qoladi, O’RTASI umuman o’zgarmaydi. Faqat 2 ta gap qo’shasiz: bittasini BOSHIga, bittasini OXIRIga. Shu 2 gapni “ko’prik” deymiz.

**Tugma:** Ko’prikni qanday topaman?

## 6.2 · The story map + 3 steps (~1.5 min)

**Xabar:** Ko’prik topish uchun hikoyangizda kimlar va qaysi lahzalar borligini bilsangiz kifoya. Mana hikoyangiz xaritasi:

*Card "Hikoya xaritasi" (the student's own details filled in):*

| ODAMLAR | LAHZALAR |
| --- | --- |
| O’qituvchingiz · my [subject] teacher | [grade]-sinfdagi maslahat |
| Do’stingiz · my friend [friend1] | Ingliz tilini jiddiy o’rganishga qaror |
| Ota-onangiz · my parents | Har kuni [hours] soat o’qish |
| Oilangiz · my family | Birinchi mock imtihondagi past ball |
| | Natija kuni |
| | Universitetga kirish |

If `friend1` is empty: input "Do’stingizning ismi (inglizcha harflarda)".

**Xabar:** Har qanday mavzu uchun shu xaritadan 1 ta odam va 1 ta lahzani tanlaysiz. Ko’prik shundan chiqadi.

*Card "3 qadam":*
1. Savollarni o’qing: kim haqida, nima haqida so’rayapti?
2. Xaritadan 1 ta odam + 1 ta lahza tanlang → BOSHIdagi gap (1-savolga javob).
3. OXIRIda o’sha odam yoki lahzaga qayting: nima bo’ldi yoki nimani his qildingiz.

**Tugma:** Misolni ko’rish

*Izoh:* The map card stays one tap away ("Xaritani ko’rish") in 6.4–6.5 and on the bridge cards in the practice lesson.

## 6.3 · Example 1: a secret (spot the pair) (~2 min)

The secret card in full on top.

**Xabar:** 1-qadam: savollar “kim bilan”, “nega aytdingiz” va “qanday his qildingiz” deb so’rayapti. 2-qadam: xaritadan qaysi juftlik eng yaxshi mos keladi?

- A · Do’stingiz + birinchi mock imtihondagi past ball → *green:* To’g’ri! Past ball haqida odatda hech kimga aytgimiz kelmaydi, demak bu haqiqiy sir. U allaqachon O’RTAda bor: “especially when I got a low score in my first mock exam”.
- B · O’qituvchingiz + [grade]-sinfdagi maslahat → *amber:* Maslahat sir emas: uni o’qituvchi aytgan, siz hech kimdan yashirmagansiz.
- C · Oilangiz + natija kuni → *amber:* Natijani hamma bilib oladi, demak bu sir emas. Sir — siz yashirgan narsa.

(Must be answered correctly to continue; a wrong option fades.)

**Xabar:** Mana ko’prik, atigi 2 ta gap:

*Audio card (English), bridge lines highlighted, MIDDLE folded with the label "O’RTASI — o’zgarmaydi":*

> I have had many secrets, but this one is special for me. **The secret was my low score in my first mock exam, and I shared it only with my friend [friend1], because I felt ashamed and needed support.** [MIDDLE] When I saw my result, I could not believe my eyes, because it was the score I had dreamed of. I was so happy that I could not sleep that night. Thanks to this result, I was accepted to [university]. **After that, I told my family my secret too, and I felt free.** That is why this was the biggest secret I have ever shared.

Speaker buttons: felt ashamed · needed support · I felt free.

**Xabar:** BOSHIdagi gap “kim bilan” va “nega” degan savollarga, OXIRIdagi gap “qanday his qildingiz” degan savolga javob beradi. Oxirgi savol uchun esa 3-savol formulasi: “I think people… because… For example…”.

**Tugma:** Keyingisi

## 6.4 · Example 2: a disagreement (you choose) (~2.5 min)

*Card:* Describe a time you had a disagreement / conflict with someone. · Who was it with? · What happened? · How was it resolved? · And explain what you learned.

**Xabar:** Endi siz tanlaysiz. Qaysi juftlik?

- A · Ota-onangiz + ingliz tilini jiddiy o’rganishga qaror → *green:* To’g’ri! Ko’p oilada farzand qaysi yo’nalishni tanlashi haqida bahs bo’ladi.
- B · Do’stingiz + birinchi mock imtihondagi past ball → *amber:* Bu yerda kelishmovchilik yo’q: do’stingiz sizni qo’llab-quvvatlagan.
- C · O’qituvchingiz + [grade]-sinfdagi maslahat → *amber:* O’qituvchi maslahat berdi va siz unga amal qildingiz, demak bahs bo’lmagan.

**Xabar:** Endi BOSHIdagi gap. Qaysi biri 1-savolga to’liq javob beradi?

- A · "I had a disagreement with my parents, because they wanted me to study [medicine], but I wanted to learn English seriously." → *green:* To’g’ri! Kim bilan va nima bo’lgani bitta gapda.
- B · "My parents and I often disagree about many things, for example about my future." → *amber:* “Kim bilan” bor, lekin “nima bo’ldi” aniq emas.
- C · "I decided to learn English seriously, and my parents were not very happy about it." → *amber:* Yaxshi gap, lekin kelishmovchilik nimadan bo’lgani aytilmadi.

**Xabar:** Endi OXIRIdagi gap. Qaysi biri “How was it resolved?” savoliga javob beradi?

- A · "When my parents saw my result, they agreed that I had made the right choice, and our conflict was resolved." → *green*
- B · "My parents were very proud of me, and we celebrated together." → *amber:* Yaxshi, lekin bahs qanday hal bo’lgani aytilmadi.

**Xabar:** Sezdingizmi? Javobga savoldagi so’zlarni qo’shdik: “disagreement”, “resolved”. Imtihonchi savolga javob berganingizni darrov eshitadi.

**Mashq:** the student says the two bridge lines aloud (free speech check: "disagreement" and "resolved" heard; self-check fallback).

Speaker buttons: disagreement · I had made the right choice · resolved.

**Tugma:** Keyingisi

*Izoh:* `[medicine]` is a new detail ("what your parents wanted", example "medicine"), asked once here and kept with the other details.

## 6.5 · Your turn: forgiving someone (no help) (~2.5 min)

*Card:* Describe a time when you forgave someone. · Who was the person? · What happened? · How did you forgive them? · And explain how it changed your relationship.

**Xabar:** Oxirgi misol, endi yordamsiz. 1 daqiqa o’ylang, keyin faqat 2 ta ko’prik gapni ayting: BOSHIdagi va OXIRIdagi.

**Tugma:** Tayyorlanishni boshlash → 1:00 (starts on tap), then recording 0:30. (grey) Xaritani ko’rish · (grey) Maslahat ("Do’stingiz sizni qanday xafa qilishi mumkin edi? Masalan, sir haqida.") — both counted.

**Result (free check):**
- ✓ / ! BOSHIda kim va nima bo’lgani ("friend" + a name heard)
- ✓ / ! OXIRIda kechirganingiz va munosabatingiz qanday o’zgargani ("forgave" heard)
- ⏱ Vaqt

**Xabar:** Mana bitta misol:

> **BOSHI:** The person was my friend [friend1]. I told him about my low mock score, but he told everyone in our class.
> **OXIRI:** Later, he apologised, and I forgave him. Since then, our friendship has become even stronger.

Speaker buttons: apologised · forgave · has become even stronger.

**Xabar (one line):** Bu tekshiruv javobingiz tuzilishini ko’radi. Grammatika va lug’atingizni baholamaydi.

**Tugma:** Davom etish · (grey) Yozuvimni tinglash · (grey) Qayta urinish

## 6.6 · The safety rule (~0.5 min)

**Xabarlar:**
1. Tayyorlanish vaqtida 20 soniyada ko’prik topilmasa, majburlamang. Savolga javob bermaydigan ko’prik ballni tushiradi.
2. Unda qisqa, haqiqiy voqeangizni ayting va o’zingiz biladigan 2–3 ta kuchli gapni qo’shing: “Although it was not easy…”, “instead of giving up…”. Oxirida yana “That is why this was the … of my life.”

**Tugma:** Tushundim

## 6.7 · Lesson complete

The first message depends on 6.5 (no claim the student hasn't just shown).

**Xabarlar:**
1. **If both rows in 6.5 are ✓:** ✓ Tabriklayman! Endi ko’prikni o’zingiz topa olasiz. **Otherwise:** Ko’prik topish usulini o’rgandingiz. Hali to’liq chiqmadi, bu normal holat: keyingi darsda yangi mavzularda yana mashq qilamiz. (+ grey “Yana urinish”, back to 6.5)
2. Daftaringizga yozing: “Kim + qaysi lahza → BOSHI. O’sha odam yoki lahza → OXIRI. O’RTASI o’zgarmaydi.”
3. Keyingi darsda bu usulni har xil mavzularda mashq qilasiz.

**Tugma:** 7-darsga o’tish · *link:* Keyinroq davom etaman

## Changes to the practice lesson (`part-2-lesson-6`, now labelled 7-dars Mashq)

- **Required bridge cards: team and tradition** (the existing hard cards). On these two cards the student builds their own bridge first: 1:00 preparation with "Xaritani ko’rish" one tap away, then the full 2-minute answer. The ready-made bridge appears only after the attempt, under the title "Mana bitta misol".
- **Optional, after the lesson ("Yana mashq qilish")**: any other hard cards that exist in the task bank (secret, disagreement, forgiveness when those tasks are added). Never required. If none exist yet, hide the link.
- **1-day plan:** 3 cards = 1 easy, 1 normal, 1 bridge (team).
- Normal-tier cards keep showing the Q1 sentence before speaking, as now.
