import { defineConfig } from "vitest/config";
import { inMemoryNetwork } from "./site/build-tools/in-memory-network.js";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "packages",
          globals: true,
          include: ["packages/*/test/**/*.test.js", "example/test/**/*.test.js"],
        },
      },
      {
        plugins: [inMemoryNetwork()],
        test: { name: "site", globals: true, include: ["site/test/**/*.test.js"] },
      },
    ],
  },
});
