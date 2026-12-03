import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    reporters: [["default", { summary: false }]],
    coverage: {
      include: ["src/**", "index.ts"],
    },
  },
});
