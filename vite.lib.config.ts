import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { CSS_TARGET } from "./vite.config";

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "lib",
    cssTarget: CSS_TARGET,
    emptyOutDir: true,
    copyPublicDir: false,
    lib: {
      entry: "src/index.ts",
      formats: ["es"],
      fileName: "molding-designer",
      cssFileName: "molding-designer",
    },
    rolldownOptions: {
      external: ["react", "react-dom", "react/jsx-runtime", "dtaw-common", "dtaw-common/core"],
    },
  },
});
