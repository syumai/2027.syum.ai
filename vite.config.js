import { defineConfig } from "vite-plus";
import "./scripts/optimize.mjs";

export default defineConfig(({ mode }) => ({
  define: { TEST: JSON.stringify(mode === "game-test") },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "three-core", test: /three\.core\.js/ },
            { name: "three-webgl", test: /three\.module\.js/ },
          ],
        },
      },
    },
  },
  fmt: { ignorePatterns: ["artifacts/**"] },
}));
