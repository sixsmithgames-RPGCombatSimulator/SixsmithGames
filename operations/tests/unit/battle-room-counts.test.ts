import assert from "node:assert/strict";
import test from "node:test";
import { getBattleRoomCounts } from "../../src/lib/product-activity/battle-room-counts";

const options = {
  preview: false,
  production: true,
  origin: "https://vcs-service.example",
  token: "test-only-token-with-at-least-32-chars",
};

test("reads VCS aggregate totals and keeps unavailable data separate from zero", async (t) => {
  const report = {
    version: 1,
    environment: "production",
    coverageStart: "2026-11-06",
    from: "2026-11-06",
    to: "2026-11-13",
    counts: { created: 0, used: 1 },
  };
  let response = Response.json(report);
  const request = t.mock.method(globalThis, "fetch", async (...[url, init]: Parameters<typeof fetch>) => {
    assert.equal(String(url), "https://vcs-service.example/api/service/operations/v1/battle-room-counts");
    assert.equal(init?.redirect, "manual");
    assert.equal(init?.cache, "no-store");
    assert.equal(new Headers(init?.headers).get("Authorization"), `Bearer ${options.token}`);
    return response;
  });

  assert.deepEqual(await getBattleRoomCounts({ ...options, preview: true }), { state: "preview" });
  assert.deepEqual(await getBattleRoomCounts({ ...options, token: undefined }), { state: "unconfigured" });
  assert.equal(request.mock.callCount(), 0);
  assert.deepEqual(await getBattleRoomCounts(options), {
    state: "ready", from: "2026-11-06", to: "2026-11-13", created: 0, used: 1,
  });
  const partialStart = "2026-11-12T21:00:00.000Z";
  response = Response.json({ ...report, from: "2026-11-12", coverageStart: "2026-11-12", partialStart });
  assert.deepEqual(await getBattleRoomCounts(options), {
    state: "ready", from: "2026-11-12", to: "2026-11-13", created: 0, used: 1, partialStart,
  });

  response = Response.json({ ...report, environment: "test" });
  assert.deepEqual(await getBattleRoomCounts(options), { state: "unavailable" });
  response = new Response(null, { status: 503 });
  assert.deepEqual(await getBattleRoomCounts(options), { state: "unavailable" });
  const before = request.mock.callCount();
  response = Response.redirect("https://other.example.invalid/", 307);
  assert.deepEqual(await getBattleRoomCounts(options), { state: "unavailable" });
  assert.equal(request.mock.callCount(), before + 1);
  response = Response.json({ ...report, from: report.to, coverageStart: report.to, counts: null });
  assert.deepEqual(await getBattleRoomCounts(options), { state: "collecting", coverageStart: report.to });
});
