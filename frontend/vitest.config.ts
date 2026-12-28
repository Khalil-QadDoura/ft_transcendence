import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}", "plugins/**/*.test.ts"],
    clearMocks: true,
  },
});
