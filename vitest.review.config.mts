import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** The shortcut review sheet (`npm run shortcuts:review`): reads the stored attempts, never part of `npm test`. */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./test/stubs/server-only.ts", import.meta.url)),
    },
  },
  test: { environment: "node", include: ["test/review/**/*.review.ts"], reporters: ["verbose"], silent: false },
});
