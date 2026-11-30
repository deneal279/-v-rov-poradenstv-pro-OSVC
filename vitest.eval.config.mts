import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Měření přesnosti vytěžení se skutečným Claude API: `npm run eval:extraction` (vyžaduje ANTHROPIC_API_KEY, stojí peníze). */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./evals/empty.ts", import.meta.url)),
    },
  },
  test: { include: ["evals/**/*.eval.ts"], testTimeout: 300_000, environment: "node" },
});
