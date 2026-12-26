import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "http://localhost:3000" } },
    include: ["src/**/*.test.ts"],
    // A fixed zone that is not UTC, so results don't depend on the computer running them.
    env: { TZ: "America/New_York" },
    restoreMocks: true,
    unstubGlobals: true,
  },
});
