import { z } from "zod";
import { closedPeriod, tampaDate, type DivisionResult } from "./model";

const day = z.iso.date();
const stamp = z.iso.datetime({ offset: true });
const key = z.string().regex(/^[a-zA-Z0-9_-]{8,96}$/);
const name = z.string().trim().min(1).max(100);
const id = z.string().regex(/^[a-zA-Z0-9_.:-]{2,120}$/);
const amount = z.number().int().min(-100_000_000_000).max(100_000_000_000);
const currency = z.string().regex(/^[A-Z]{3}$/);
const reviewUrl = z.url({ protocol: /^https$/ }).refine((value) => {
  const url = new URL(value);
  return !url.search && !url.hash && !url.username && !url.password &&
    ["dashboard.stripe.com", "www.patreon.com", "itch.io", "dashboard.fourthwall.com"].includes(url.hostname);
});
const reference = z.strictObject({ label: name, reference: id, date: day, href: reviewUrl.optional() });
const channel = z.enum(["stripe", "patreon", "fourthwall", "itch-io", "other"]);
const range = z.strictObject({ start: day, end: day });
const common = { version: z.literal(1), company: z.literal("sixsmith-games"), period: range, reviewedAt: stamp };

const purchaseBatch = z.strictObject({
  channel,
  coverage: z.enum(["complete", "inactive", "incomplete"]),
  fromInception: z.boolean(),
  through: day,
  evidence: reference,
  payments: z.array(z.strictObject({
    id, customer: key.nullable(), state: z.enum(["settled", "pending", "failed", "test", "disputed"]),
    settledAt: stamp.nullable(), currency, grossMinor: amount.nonnegative(), reversedMinor: amount.nonnegative(),
  })).max(8000),
});
const accessBatch = z.strictObject({
  channel,
  coverage: z.enum(["complete", "inactive", "incomplete"]),
  evidence: reference,
  opening: z.array(key).max(8000),
  closing: z.array(key).max(8000),
  unresolved: z.number().int().nonnegative(),
});

export const financeEvidenceSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...common, kind: z.literal("purchases"), sources: z.array(purchaseBatch).min(1).max(5) }),
  z.strictObject({ ...common, kind: z.literal("paid-access"), sources: z.array(accessBatch).min(1).max(5) }),
  z.strictObject({
    ...common, kind: z.literal("statement-close"), deadline: stamp,
    coverage: z.enum(["complete", "incomplete"]),
    statement: reference, ledger: reference,
    items: z.array(z.strictObject({
      id, amountMinor: amount, currency, match: z.strictObject({
        ledgerId: id, amountMinor: amount, currency, verifiedAt: stamp,
      }).nullable(),
    })).max(8000),
  }),
]);

export type FinanceEvidence = z.infer<typeof financeEvidenceSchema>;
export type FinanceMetric = {
  division: 2 | 3 | 6;
  kind: FinanceEvidence["kind"];
  reviewedAt: string;
  metric: DivisionResult["metric"];
};

const PURCHASE_CHANNELS = ["stripe", "patreon", "fourthwall", "itch-io"] as const;
const SUBSCRIPTION_CHANNELS = ["stripe", "patreon"] as const;

/** Checks that the stated window is a closed Tampa month or Monday–Sunday week. */
function validPeriod(input: FinanceEvidence, now: Date) {
  const reviewed = new Date(input.reviewedAt);
  if (reviewed.getTime() > now.getTime() + 300_000) return false;
  const [year, month, day] = input.period.end.split("-").map(Number);
  const tomorrow = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
  const expected = closedPeriod(tomorrow, input.kind === "paid-access");
  return input.period.start === expected.start && input.period.end === expected.end && input.period.end < tampaDate(reviewed);
}

/** Produces a dated Operations measure from complete evidence or keeps it visibly pending. */
export function calculateFinanceMetric(input: FinanceEvidence, now = new Date()): FinanceMetric {
  if (!validPeriod(input, now)) throw new Error("Use a fully closed Tampa reporting period and a valid review date.");
  const { period, reviewedAt, kind } = input;
  const references = kind === "statement-close" ? [input.statement, input.ledger] : input.sources.map((source) => source.evidence);
  if (references.some((source) => source.date > tampaDate(new Date(reviewedAt)))) {
    throw new Error("Evidence cannot be dated after the review.");
  }
  const make = (division: FinanceMetric["division"], state: DivisionResult["metric"]["state"],
    numerator: number | null, denominator: number | null, note: string,
    evidence: DivisionResult["metric"]["evidence"]): FinanceMetric => ({
    division, kind, reviewedAt, metric: { ...period, state, numerator, denominator, note, evidence },
  });

  if (kind === "statement-close") {
    const unique = new Set<string>();
    const ledgerMatches = new Set<string>();
    let timely = 0;
    let unmatched = 0;
    let late = 0;
    if (new Date(input.deadline) > new Date(reviewedAt)) {
      throw new Error("The statement close deadline must have passed by review.");
    }
    for (const item of input.items) {
      if (unique.has(item.id)) throw new Error("The statement contains a duplicate transaction.");
      unique.add(item.id);
      const match = item.match;
      if (!match) { unmatched++; continue; }
      if (ledgerMatches.has(match.ledgerId)) throw new Error("A ledger entry matches more than one statement transaction.");
      ledgerMatches.add(match.ledgerId);
      if (match.currency !== item.currency || match.amountMinor !== item.amountMinor ||
          new Date(match.verifiedAt) > new Date(reviewedAt)) {
        throw new Error("A statement match differs in amount, currency, or review timing.");
      }
      if (new Date(match.verifiedAt) <= new Date(input.deadline)) timely++;
      else late++;
    }
    const proof = [input.statement, input.ledger];
    if (input.statement.reference === input.ledger.reference) {
      throw new Error("Provide distinct statement and ledger references.");
    }
    const note = unmatched + " unmatched · " + late + " matched after the deadline.";
    return input.coverage === "complete"
      ? make(3, "measured", timely, unique.size, note, proof)
      : make(3, "partial", timely, null, "Complete statement population pending. " + note, proof);
  }

  const sources = new Map(input.sources.map((source) => [source.channel, source]));
  if (sources.size !== input.sources.length) throw new Error("Include each channel at most once.");
  const proof = input.sources.map((source) => source.evidence);
  const required = kind === "paid-access" ? SUBSCRIPTION_CHANNELS : PURCHASE_CHANNELS;
  const missing = required.filter((source) => !sources.has(source));
  const unverified = input.sources.filter((source) => source.coverage === "incomplete").map((source) => source.channel);
  const gaps = [...missing, ...unverified];

  if (kind === "paid-access") {
    const opening = new Set<string>();
    const closing = new Set<string>();
    let unresolved = 0;
    for (const source of input.sources) {
      if (source.coverage === "inactive" && (source.opening.length || source.closing.length || source.unresolved)) {
        throw new Error("An inactive subscription channel cannot contain paid membership records.");
      }
      for (const customer of source.opening) opening.add(customer);
      for (const customer of source.closing) closing.add(customer);
      unresolved += source.unresolved;
    }
    if (gaps.length || unresolved > 0) {
      const missingSources = gaps.length ? "Coverage pending for " + gaps.join(", ") + ". " : "";
      return make(2, "pending", null, null, missingSources + unresolved + " unresolved paid identities.", proof);
    }
    const lost = [...opening].filter((customer) => !closing.has(customer)).length;
    return make(2, "measured", lost, opening.size, "Opening customers matched at studio level across paid-access sources.", proof);
  }

  const earliest = new Map<string, string>();
  let unresolved = 0;
  for (const source of input.sources) {
    if (source.through < period.end || (source.coverage !== "inactive" && !source.fromInception)) {
      gaps.push(source.channel);
    }
    if (source.coverage === "inactive" && source.payments.length) {
      throw new Error("An inactive purchase channel cannot contain payment records.");
    }
    const keys = new Set<string>();
    for (const payment of source.payments) {
      if (keys.has(payment.id)) throw new Error("The channel contains a duplicate payment.");
      keys.add(payment.id);
      if (payment.reversedMinor > payment.grossMinor) throw new Error("A reversal exceeds its original payment.");
      if (payment.state === "disputed") { unresolved++; continue; }
      if (payment.state !== "settled" || payment.grossMinor <= payment.reversedMinor) continue;
      if (!payment.settledAt || !payment.customer) {
        unresolved++;
        continue;
      }
      const settlement = new Date(payment.settledAt);
      if (settlement > new Date(reviewedAt)) throw new Error("A settlement occurred after the review.");
      const date = tampaDate(settlement);
      if (date > source.through) throw new Error("A settlement is outside its declared source coverage.");
      if (!earliest.has(payment.customer) || date < earliest.get(payment.customer)!) earliest.set(payment.customer, date);
    }
  }
  if (gaps.length || unresolved) {
    const missingSources = gaps.length ? "History pending for " + [...new Set(gaps)].join(", ") + ". " : "";
    return make(6, "pending", null, null, missingSources + unresolved + " unresolved payments or identities.", proof);
  }
  const count = [...earliest.values()].filter((d) => d >= period.start && d <= period.end).length;
  return make(6, "measured", count, null, "Distinct earliest positive settled purchases across the reviewed channels.", proof);
}
