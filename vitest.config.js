import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    include: ["{test,packages/*/test,example/test,site/test}/**/*.test.js"],
  },
});
