import assert from "node:assert/strict";
import test from "node:test";
import { closedPeriod, DIVISIONS, metricLabel, scorecardSchema, tampaDate, type Scorecard } from "../../src/lib/scorecard/model";

function example(): Scorecard {
  const reportDate = "2026-12-08";
  return {
    version: 1, company: "sixsmith-games", reportDate, reviewedAt: "2026-12-08T23:45:00Z",
    divisions: DIVISIONS.map((item) => ({
      division: item.number,
      metric: {
        ...closedPeriod(reportDate, item.number === 2),
        state: "pending", numerator: null, denominator: null,
        note: "Coverage unavailable.", evidence: [],
      },
      produced: null,
      due: { action: "Confirm assignment.", owner: item.owner, date: null, state: "proposed" },
      evidence: [],
    })),
  };
}

test("selects the latest closed Tampa week and month across Monday and month boundaries", () => {
  assert.equal(tampaDate(new Date("2026-11-02T04:59:00Z")), "2026-11-01");
  assert.equal(tampaDate(new Date("2026-11-02T05:00:00Z")), "2026-11-02");
  assert.deepEqual(closedPeriod("2026-12-06", false), { start: "2026-11-23", end: "2026-11-29" });
  assert.deepEqual(closedPeriod("2026-12-07", false), { start: "2026-11-30", end: "2026-12-06" });
  assert.deepEqual(closedPeriod("2027-01-01", true), { start: "2026-12-01", end: "2026-12-31" });
});

test("keeps verified zero, none due, opening cohort N/A and pending distinct", () => {
  const packet = example();
  const evidence = [{ label: "Close record", reference: "Close 2026-12-06", date: "2026-12-07" }];
  Object.assign(packet.divisions[0].metric, { state: "measured", numerator: 0, denominator: 0, evidence });
  Object.assign(packet.divisions[1].metric, { state: "measured", numerator: 0, denominator: 0, evidence });
  Object.assign(packet.divisions[3].metric, { state: "measured", numerator: 0, evidence });
  assert.equal(scorecardSchema.safeParse(packet).success, true);
  assert.equal(metricLabel(packet.divisions[0].metric, "ratio"), "None due");
  assert.equal(metricLabel(packet.divisions[1].metric, "churn"), "N/A · no opening customers");
  assert.equal(metricLabel(packet.divisions[3].metric, "count"), "0");
  assert.equal(metricLabel(packet.divisions[5].metric, "count"), "Pending");
});

test("rejects incomplete counts presented as measured, duplicate divisions, and unsafe evidence links", () => {
  const packet = example();
  const row = packet.divisions[1];
  row.metric.state = "measured";
  row.metric.numerator = 0;
  assert.equal(scorecardSchema.safeParse(packet).success, false);
  row.metric.denominator = 10;
  row.metric.evidence.push({ label: "Payment source", reference: "Month closing", date: "2026-12-02", href: "/\\example.com" });
  assert.equal(scorecardSchema.safeParse(packet).success, false);
  row.metric.evidence[0].href = "/subscriptions/reconciliation";
  assert.equal(scorecardSchema.safeParse(packet).success, true);
  packet.divisions[6].division = 6;
  assert.equal(scorecardSchema.safeParse(packet).success, false);
});
