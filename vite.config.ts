import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import type { HtmlTagDescriptor } from "vite";
import { THEME_SCRIPT } from "dtaw-common";

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    {
      name: "theme-script",
      transformIndexHtml: (): Array<HtmlTagDescriptor> => [
        { tag: "script", children: THEME_SCRIPT, injectTo: "head" },
      ],
    },
  ],
  test: {
    projects: [
      {
        extends: true,
        test: { name: "logic", include: ["tests/**/*.test.ts"], environment: "node" },
      },
      {
        extends: true,
        test: {
          name: "components",
          include: ["tests/**/*.test.tsx"],
          environment: "jsdom",
          setupFiles: ["tests/setup/dom.ts"],
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      reporter: ["text", "html", "lcov"],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 },
    },
  },
});
