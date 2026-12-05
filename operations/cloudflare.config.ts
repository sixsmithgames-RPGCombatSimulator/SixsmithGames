import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "sixsmith-operations",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-11-16",
    compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
    workersDev: false,
    previewUrls: false,
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  }),
});
