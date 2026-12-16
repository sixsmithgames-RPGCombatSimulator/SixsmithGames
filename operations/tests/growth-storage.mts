import { strict as assert } from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setupGrowth, checkGrowth } from "../src/lib/growth/setup";
import { PgDialect } from "drizzle-orm/pg-core";
import { empty, transition, approved } from "../src/lib/growth/model";
import { commitQuery, trafficQuery } from "../src/lib/growth/queries";

// External test-only PGlite directory. No database URLs, app credentials or network access.
const { PGlite } = createRequire(resolve(process.argv[2], "test.cjs"))(
  "@electric-sql/pglite",
);
const db = new PGlite();
for (const file of readdirSync("drizzle")
  .filter((x) => x.endsWith(".sql") && !x.startsWith("0003"))
  .sort())
  await db.exec(readFileSync("drizzle/" + file, "utf8"));
const dialect = new PgDialect();
const exec = async (q: ReturnType<typeof commitQuery>) => {
  const { sql, params } = dialect.sqlToQuery(q);
  return (await db.query(sql, params)).rows;
};
assert.deepEqual((await exec(checkGrowth))[0], {
  installed: false,
  ready: true,
});
await exec(setupGrowth);
assert.deepEqual((await exec(checkGrowth))[0], {
  installed: true,
  ready: true,
});
await db.exec(readFileSync("drizzle/0003_growth_pilot.sql", "utf8"));
const now = new Date("2026-12-15T12:00:00Z");
let board = empty();
async function apply(input: unknown) {
  const change = await transition(board, input, now);
  const query = commitQuery(change, "fixture_owner");
  assert.equal((await exec(query)).length, 1);
  assert.equal((await exec(query)).length, 0);
  board = (await db.query("select payload from growth_board")).rows[0].payload;
  assert.equal(board.revision, change.board.revision);
}
await apply({
  type: "brief",
  reference: "Fixture only",
  expires: "2026-12-18",
  verified: true,
});
const experiment = {
  type: "experiment",
  hypothesis: "A short example helps GMs prepare",
  baseline: "Fixture period",
  success: "One useful event",
  stop: "Uncertain coverage",
  review: "2026-12-17",
  confirmed: true,
};
await apply(experiment);
await assert.rejects(transition(board, experiment, now));
const url = "https://www.sixsmithgames.com/";
await apply({
  type: "add",
  entry: {
    url,
    summary: "Turn order?",
    observed: "2026-12-15",
    intent: "problem",
    policy: "promotion allowed",
    rules: "Owned page",
    permitted: true,
    fit: "verified",
    useful: true,
  },
});
const id = board.items[0].id;
await apply({
  type: "draft",
  id,
  draft: {
    format: "GM tip",
    text: "Put initiative cards in order.",
    assets: "Text only",
    by: "2026-12-16",
    link: true,
  },
});
const version = board.items[0].versions[0].id;
await apply({
  type: "decision",
  id,
  version,
  status: "approved",
  checked: true,
  reason: "Fixture",
});
assert.match(
  approved(board, board.items[0], "2026-12-15")!.body,
  /utm_campaign=studio_encounter_20261215_1/,
);
await apply({
  type: "proof",
  id,
  version,
  status: "published",
  location: url,
  when: now.toISOString(),
  reason: "Owner fixture",
});
await apply({
  type: "issue",
  url,
  kind: "defect",
  finding: "Fixture only",
  acceptance: "CTA present",
  due: "2026-12-16",
});
await apply({
  type: "resolve",
  id: board.issues[0].id,
  evidence: "Fixture retest passed",
});
await apply({
  type: "review",
  decision: "stop",
  evidence: "Fixture complete",
  next: "2026-12-21",
  minutes: 8,
});
assert.equal(
  (await db.query("select count(*) from audit_events")).rows[0].count,
  board.revision,
);
assert.equal(
  (await db.query("select status from approvals")).rows[0].status,
  "approved",
);
assert.equal(
  (await db.query("select status from campaigns")).rows[0].status,
  "closed",
);
await db.exec(
  "insert into web_analytics_events(event_id,contract_version,event_name,environment,occurred_at,path,landing_path,source_type,source_detail,utm_medium,utm_campaign,consent_state,country_code,device_type) select id,1,'page_view','production',now()-interval '2 days','/','/','direct','direct','community',id,'unknown','US','desktop' from (values ('studio_encounter_20261215_1'),('unrelated')) t(id)",
);
const traffic = await exec(trafficQuery(board.plans[0].code));
assert.equal(traffic[0].recent, 1);
await apply({ type: "purge", id, confirmed: true });
assert.deepEqual(
  (await db.query("select payload from proposal_versions")).rows[0].payload,
  {},
);
assert.equal(board.items.length, 0);
await db.close();
console.log(
  "PASS · four migrations, campaign, exact approval, owner proof, finding, review, traffic isolation, replay protection and purge",
);
