import assert from "node:assert/strict";
import { build } from "esbuild";
import { createRequire } from "node:module";

// Run the actual server boundaries against in-memory Clerk and storage doubles.
const doubles = {
  "server-only": "",
  react: "export const cache=fn=>fn",
  "next/navigation": "export function redirect(where){throw Error(where)}",
  "@clerk/nextjs/server":
    "export const auth=async()=>({userId:globalThis.subject?.id}); export const currentUser=async()=>globalThis.subject",
  "@/db/client":
    "export function getDatabase(){globalThis.reads++;throw Error('No fixture storage')}",
};
const out = await build({
  entryPoints: ["src/lib/growth/store.ts"],
  format: "cjs",
  platform: "node",
  bundle: true,
  write: false,
  plugins: [
    {
      name: "isolate",
      setup(ctx) {
        ctx.onResolve({ filter: /.*/ }, ({ path }) =>
          Object.hasOwn(doubles, path)
            ? { path, namespace: "double" }
            : undefined,
        );
        ctx.onLoad({ filter: /.*/, namespace: "double" }, ({ path }) => ({
          contents: doubles[path],
        }));
      },
    },
  ],
});
const mod = { exports: {} };
new Function("module", "exports", "require", out.outputFiles[0].text)(
  mod,
  mod.exports,
  createRequire(import.meta.url),
);
const { readGrowth, saveGrowth, copyCurrent, initializeGrowth } = mod.exports;
Object.assign(process.env, {
  OPERATIONS_RUNTIME_MODE: "connected",
  OPERATIONS_ALLOWED_EMAIL: "owner@example.invalid",
  DATABASE_URL: "unused",
  CLERK_SECRET_KEY: "fixture",
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "fixture",
  GROWTH_PILOT: "enabled",
  VERCEL_ENV: "development",
});
globalThis.reads = 0;
for (const operation of [
  () => initializeGrowth(),
  () => readGrowth(),
  () => saveGrowth(0, "{}"),
  () => copyCurrent(0, "x", "y"),
]) {
  globalThis.subject = null;
  await assert.rejects(operation(), /sign-in/);
  globalThis.subject = {
    id: "other",
    primaryEmailAddress: { emailAddress: "other@example.invalid" },
  };
  await assert.rejects(operation(), /access-denied/);
}
globalThis.subject = {
  id: "owner",
  primaryEmailAddress: { emailAddress: "owner@example.invalid" },
};
assert.match(await saveGrowth(0, "x".repeat(16385)), /16 KiB/);
process.env.GROWTH_PILOT = "off";
assert.equal(await initializeGrowth(), false);
assert.equal(await readGrowth(), null);
assert.equal(await saveGrowth(0, "{}"), "Read only");
process.env.OPERATIONS_RUNTIME_MODE = "preview";
process.env.GROWTH_PILOT = "enabled";
assert.equal(await saveGrowth(0, "{}"), "Read only");
assert.equal(await copyCurrent(0, "x", "y"), null);
assert.equal(await initializeGrowth(), false);
assert.equal((await readGrowth()).preview, true);
assert.equal(globalThis.reads, 0);
process.env.OPERATIONS_RUNTIME_MODE = "connected";
delete process.env.GROWTH_PILOT;
assert.equal(await readGrowth(), null);
assert.equal(globalThis.reads, 1);
console.log(
  "PASS · owner guard, anonymous and signed-in denial, preview, disabled, oversize and storage failure",
);
