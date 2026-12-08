import assert from "node:assert/strict";
import test from "node:test";
import { calculateFinanceMetric, financeEvidenceSchema, type FinanceEvidence } from "../../../src/lib/scorecard/finance-model";
import { metricLabel } from "../../../src/lib/scorecard/model";

const evidence = (ref: string) => ({ label: ref, reference: ref, date: "2026-12-08" });
const now = new Date("2026-12-08T17:00:00Z");
const common = { version: 1, company: "sixsmith-games", reviewedAt: now.toISOString() } as const;
const week = { start: "2026-11-30", end: "2026-12-06" };

test("churn counts each opening customer once and retains cross-channel movers", () => {
  const input: FinanceEvidence = {
    ...common, kind: "paid-access", period: { start: "2026-11-01", end: "2026-11-30" },
    sources: [
      { channel: "stripe", coverage: "complete", evidence: evidence("stripe"), opening: ["customer_one", "customer_two"], closing: [], unresolved: 0 },
      { channel: "patreon", coverage: "complete", evidence: evidence("patreon"), opening: ["customer_one"], closing: ["customer_two", "customer_new"], unresolved: 0 },
    ],
  };
  const { metric } = calculateFinanceMetric(financeEvidenceSchema.parse(input), now);
  assert.equal(metric.numerator, 1);
  assert.equal(metric.denominator, 2);
  assert.equal(metricLabel(metric, "churn"), "50%");
  assert.equal(calculateFinanceMetric({ ...input, sources: input.sources.slice(0, 1) }, now).metric.state, "pending");
  const empty = { ...input, sources: input.sources.map((source) => ({ ...source, opening: [], closing: [] })) };
  assert.equal(metricLabel(calculateFinanceMetric(empty, now).metric, "churn"), "N/A · no opening customers");
});

test("first-time purchasers use studio history, negative evidence, and Tampa reporting dates", () => {
  const item = (id: string, customer: string, settledAt: string, reversedMinor = 0) => ({
    id, customer, settledAt, state: "settled" as const, currency: "USD", grossMinor: 100, reversedMinor,
  });
  const input: FinanceEvidence = {
    ...common, kind: "purchases", period: week,
    sources: [
      { channel: "stripe", coverage: "complete", fromInception: true, through: week.end, evidence: evidence("stripe"), payments: [
        item("first", "customer_one", "2026-11-30T04:59:00Z"),
        item("refunded", "customer_two", "2026-11-28T16:00:00Z", 100),
      ] },
      { channel: "patreon", coverage: "complete", fromInception: true, through: week.end, evidence: evidence("patreon"), payments: [
        item("now", "customer_one", "2026-11-30T05:00:00Z"),
        item("new", "customer_two", "2026-12-07T04:59:00Z"),
      ] },
      { channel: "fourthwall", coverage: "inactive", fromInception: false, through: week.end, evidence: evidence("fourthwall"), payments: [] },
      { channel: "itch-io", coverage: "complete", fromInception: true, through: week.end, evidence: evidence("itch-io"), payments: [] },
    ],
  };
  assert.equal(calculateFinanceMetric(financeEvidenceSchema.parse(input), now).metric.numerator, 1);
  const amended = {
    ...input,
    sources: input.sources.map((source) => source.channel === "patreon"
      ? { ...source, through: "2026-12-05", payments: source.payments.slice(0, 1) }
      : source),
  };
  assert.equal(calculateFinanceMetric(amended, now).metric.state, "pending");
});

test("weekly statement close checks each match and counts only those verified by deadline", () => {
  const input: FinanceEvidence = {
    ...common, kind: "statement-close", period: week, coverage: "complete", deadline: "2026-12-07T17:00:00Z",
    statement: evidence("bank-statement"), ledger: evidence("ledger-close"),
    items: [
      { id: "bank1", amountMinor: -500, currency: "USD", match: { ledgerId: "journal1", amountMinor: -500, currency: "USD", verifiedAt: "2026-12-07T16:00:00Z" } },
      { id: "bank2", amountMinor: -500, currency: "USD", match: { ledgerId: "journal2", amountMinor: -500, currency: "USD", verifiedAt: "2026-12-07T19:00:00Z" } },
      { id: "bank3", amountMinor: 500, currency: "USD", match: null },
    ],
  };
  const { metric } = calculateFinanceMetric(financeEvidenceSchema.parse(input), now);
  assert.equal(metricLabel(metric, "ratio"), "1 / 3");
  assert.equal(calculateFinanceMetric({ ...input, coverage: "incomplete" }, now).metric.denominator, null);
  assert.throws(() => calculateFinanceMetric({ ...input, items: [input.items[0], { ...input.items[0], id: "bank4" }] }, now), /more than one/);
  assert.throws(() => calculateFinanceMetric({ ...input, period: { ...week, end: "2026-12-05" } }, now), /fully closed/);
});
