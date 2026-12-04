import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@commun": resolve("src/commun"),
      "@principal": resolve("src/main"),
      "@interface": resolve("src/renderer"),
      "@briques": resolve("src/briques"),
      "@app": resolve("src/app"),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    testTimeout: 20000,
  },
});
