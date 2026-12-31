import { defineConfig } from "cf/config";
export default defineConfig({
  worker: {
    name: "syumai-2027",
    compatibilityDate: "2026-12-13",
    workersDev: false,
    domains: ["2027.syum.ai"],
  },
});
