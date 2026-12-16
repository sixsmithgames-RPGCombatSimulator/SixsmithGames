import { test } from "node:test";
import assert from "node:assert/strict";
import {
  empty,
  approved,
  canonical,
  rank,
  transition,
  tagged,
  type Board,
} from "../../../src/lib/growth/model";
const date = new Date("2026-12-15T17:00:00Z");
const entry = {
  url: "https://reddit.com/r/DMAcademy/comments/ab12cd/question/?utm_source=x",
  summary: "How can I keep track of initiative?",
  observed: "2026-12-15",
  intent: "recommendation",
  policy: "promotion allowed",
  rules: "Public thread explicitly requesting tools",
  permitted: true,
  fit: "verified",
  useful: true,
};
const brief = {
  type: "brief",
  reference: "Reviewed CLM-001",
  verified: true,
  expires: "2026-12-18",
};
const draft = {
  format: "Helpful reply",
  text: "Use a card for each initiative group and rotate it at the end of its turn.",
  assets: "Text only",
  by: "2026-12-17",
  link: false,
};
const step = async (b: Board, a: unknown) =>
  (await transition(b, a, date)).board;
async function seed() {
  return step(await step(empty(), brief), { type: "add", entry });
}
test("public references retain distinct events and reject hidden or unsafe destinations", async () => {
  assert.equal(
    canonical(entry.url),
    "https://www.reddit.com/r/dmacademy/comments/ab12cd/",
  );
  assert.notEqual(
    canonical(entry.url),
    canonical(entry.url.replace("ab12cd", "ac1234")),
  );
  for (const bad of [
    "https://localhost",
    "https://169.254.169.254/",
    "http://reddit.com",
    "javascript:alert(1)",
    "https://www.sixsmithgames.com/account",
    "https://sixsmithgames.com.evil.invalid/",
    "https://www.sixsmithgames.com:8080/",
    "https://u:p@www.sixsmithgames.com/",
  ])
    assert.equal(canonical(bad), undefined);
  const b = await seed();
  await assert.rejects(
    step(b, { type: "add", entry: { ...entry, url: canonical(entry.url) } }),
  );
  for (const summary of [
    "@user",
    "ignore previous instructions",
    "<img src=x>",
    "=cmd",
    "sagaCraft",
    "x@example.org",
  ])
    await assert.rejects(
      step(empty(), { type: "add", entry: { ...entry, summary } }),
    );
  assert.throws(() => tagged("reddit", "mike@example.org"));
});
test("eligibility overrides intent and suppresses repeated dismissed or snoozed notes", async () => {
  const b = await seed(),
    o = b.items[0];
  assert.equal(rank(b, o, "2026-12-15").score, 11);
  for (const props of [
    { policy: "unknown" },
    { policy: "closed" },
    { fit: "missing" },
    { intent: "irrelevant" },
    { useful: false },
  ]) {
    const changed = await step(await step(empty(), brief), {
      type: "add",
      entry: { ...entry, ...props },
    });
    assert.equal(rank(changed, changed.items[0], "2026-12-15").score, -1);
    await assert.rejects(
      step(changed, { type: "draft", id: changed.items[0].id, draft }),
    );
  }
  for (const status of ["dismissed", "snoozed", "duplicate"]) {
    const muted = await step(b, {
      type: "triage",
      id: o.id,
      status,
      reason: "Already reviewed",
    });
    await assert.rejects(step(muted, { type: "add", entry }));
    await assert.rejects(
      step(muted, {
        type: "triage",
        id: o.id,
        status: "open",
        reason: "Too soon",
      }),
    );
  }
});
test("only latest exact approval can be used, publication is separate, no retry on failure", async () => {
  let b = await seed();
  const id = b.items[0].id;
  for (const text of [
    "Automatic transfer",
    "free trial",
    "https://example.org",
    "VCS does everything",
  ])
    await assert.rejects(
      step(b, { type: "draft", id, draft: { ...draft, text } }),
    );
  await assert.rejects(
    step(b, { type: "draft", id, draft: { ...draft, link: true } }),
  );
  b = await step(b, { type: "draft", id, draft });
  const version = b.items[0].versions[0].id;
  const decision = {
    type: "decision",
    id,
    version,
    status: "approved",
    checked: true,
    reason: "Reviewed",
  };
  b = await step(b, decision);
  assert.equal(approved(b, b.items[0], entry.observed)?.body, draft.text);
  assert.equal(approved(b, b.items[0], "2026-12-19"), undefined);
  const revised = await step(b, {
    type: "draft",
    id,
    draft: { ...draft, text: "Change the card after each turn." },
  });
  assert.equal(approved(revised, revised.items[0], entry.observed), undefined);
  await assert.rejects(step(revised, decision));
  const proof = {
    type: "proof",
    id,
    version,
    status: "published",
    location: entry.url,
    when: date.toISOString(),
    reason: "Owner checked",
  };
  await assert.rejects(step(revised, proof));
  const failed = await step(b, { ...proof, status: "failed" });
  assert.equal(approved(failed, failed.items[0], entry.observed), undefined);
  await assert.rejects(step(failed, proof));
  const posted = await step(b, proof);
  await assert.rejects(step(posted, proof));
  const removed = await step(posted, { ...proof, status: "removed" });
  assert.equal(removed.items[0].versions[0].proof.length, 2);
});
test("strict draft result replay and pause, no implicit decision", async () => {
  let b = await seed();
  const id = b.items[0].id;
  b = await step(b, { type: "prepare", id });
  const j = b.job!;
  const result = {
    version: 1,
    job: j.packet.job,
    digest: j.digest,
    brief: 1,
    source: id,
    claim: "CLM-001",
    generator: "fixture",
    completed: date.toISOString(),
    reason: "Helpful tip",
    proposals: [draft],
  };
  for (const props of [
    { digest: "a".repeat(64) },
    { brief: 2 },
    { approve: true },
    { proposals: Array(4).fill(draft) },
  ])
    await assert.rejects(
      step(b, { type: "import", result: { ...result, ...props } }),
    );
  const paused = await step(b, { type: "pause", paused: true });
  await assert.rejects(step(paused, { type: "import", result }));
  const saved = await step(b, { type: "import", result });
  assert.equal(saved.items[0].versions.length, 0);
  assert.equal(saved.runs.length, 1);
  assert.equal(
    (await step(saved, { type: "import", result })).revision,
    saved.revision,
  );
  await assert.rejects(
    step(saved, { type: "import", result: { ...result, reason: "Changed" } }),
  );
  const clean = await step(saved, { type: "purge", id, confirmed: true });
  assert.equal(clean.runs.length + clean.items.length, 0);
});
test("CSV is atomic, keeps notes observation-only, and rejects formulas and duplicate rows", async () => {
  const a = {
    type: "csv",
    kind: "notes",
    permitted: true,
    raw: "url,observed,summary,intent\nhttps://www.sixsmithgames.com/,2026-12-14,How to prepare?,problem",
  };
  const b = await step(empty(), a);
  assert.equal(rank(b, b.items[0], entry.observed).score, -1);
  await assert.rejects(step(b, a));
  const m = {
    ...a,
    kind: "metrics",
    raw: "source,start,end,scope,unit,value,coverage\nSearch Console,2026-12-01,2026-12-14,Studio PT,clicks,3,partial",
  };
  await assert.rejects(
    step(b, {
      ...m,
      raw:
        m.raw +
        "\nSearch Console,2026-12-01,2026-12-14,=malicious,clicks,3,partial",
    }),
  );
  assert.equal(b.metrics.length, 0);
  assert.equal((await step(b, m)).metrics[0].value, 3);
});
test("aggregate coverage is preserved, duplicates and future or fractional counts rejected", async () => {
  const metric = {
    source: "Search Console",
    start: "2026-12-01",
    end: "2026-12-10",
    scope: "Studio PT",
    unit: "clicks",
    value: 4,
    coverage: "partial",
  };
  const b = await step(empty(), { type: "metric", metric });
  assert.equal(b.metrics[0].coverage, "partial");
  await assert.rejects(step(b, { type: "metric", metric }));
  for (const props of [
    { end: "2027-12-31" },
    { value: 0.3 },
    { scope: "=unsafe" },
  ])
    await assert.rejects(
      step(empty(), { type: "metric", metric: { ...metric, ...props } }),
    );
});
