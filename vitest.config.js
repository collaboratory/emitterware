import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { globals: true, include: ["packages/*/test/**/*.test.js", "example/test/**/*.test.js"] },
});
