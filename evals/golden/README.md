# Golden cases

One JSON file per case the owner approved on the admin Tekshiruv page. Written by

    npm run golden:import <cefro-review-export-*.json>

and checked by `test/golden/golden.test.ts`: the app's recommended lesson (detectors -> explain -> first reason's lesson)
must still be the approved one. A case with `knownDisagreement: true` is expected to fail until a rule is fixed and
approved; clear the flag once it passes. Files hold anonymous ids and scrubbed transcripts only (pilot consent).
