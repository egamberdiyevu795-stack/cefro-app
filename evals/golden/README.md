# Golden cases

One JSON file per case the owner approved on the admin Tekshiruv page. Written by

    npm run golden:import <cefro-review-export-*.json>

and checked by `test/golden/golden.test.ts`: the app's recommended lesson (caps -> explain -> first reason's lesson) must
still be the approved one. A case with `knownDisagreement: true` is expected to fail until a rule is fixed and approved;
clear the flag once it passes.

**This repo is public. A fixture holds no student text**: no transcript, no evidence quote, no model answer, no note, no
task prompt. Only the caps and scoring numbers, question/point statuses, the prompt-dependence level, the names and types
of repeated error patterns, the shortcuts that fired and the approved lesson. The import strips the rest, and the suite
fails if a fixture holds a string longer than 60 characters. The export file itself (`cefro-review-export-*.json`) has the
transcripts: keep it on your computer, never commit it.
