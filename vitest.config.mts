import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./test/stubs/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Most tests feed fake audio bytes to fake providers; the Speech Activity Guard has its own tests, which switch it on.
    // The extra quick-wins AI call never runs in the suite unless a test installs its own fake model.
    // The audio step (pronunciation from the recording) is off unless a test turns it on with a fake assessor.
    // Parts 1.1 and 3 are live by default since 2026-11-15; the suite keeps them closed so the "part not live" rules
    // (Coming soon, 404, refused uploads) stay tested. src/config/features.test.ts checks the real defaults.
    env: { QUICK_WINS_DETECTION: "off", SPEECH_GUARD: "off", AUDIO_ASSESSMENT: "off", SCORING_ACCOUNT_REQUIRED: "off", PART_1_1_LIVE: "false", PART_1_2_LIVE: "false", PART_3_LIVE: "false", DAY_PLAN: "off" },
    include: ["src/**/*.test.ts", "test/**/*.test.ts"],
    exclude: ["test/live/**", "e2e/**", "node_modules/**"],
  },
});
