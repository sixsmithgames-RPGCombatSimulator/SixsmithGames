import { z } from "zod";

export const DIVISIONS = [
  { number: 1, name: "Communications", owner: "VP of Studio Operations",
    metric: "Items completed correctly and on time", unit: "ratio", basis: "completed / due",
    source: "AdminScale orders and the operations log", href: "https://adminscale.reganwater.com/scales",
    rule: "Count distinct due items by function when the correct recipient accepted the work by its due time." },
  { number: 2, name: "Dissemination", owner: "VP of Marketing and Sales",
    metric: "Paid-customer churn", unit: "churn", basis: "lost / opening paid customers",
    source: "Subscription reconciliation", href: "/subscriptions/reconciliation",
    rule: "Of the customers paying at month start, count those with no paid access at month-end across all channels, including Patreon." },
  { number: 3, name: "Treasury", owner: "VP of Finance",
    metric: "Transactions reconciled by close", unit: "ratio", basis: "reconciled / due",
    source: "Accounting and settlement records", href: "/accounting",
    rule: "Count statement transactions matched by the close deadline. Trace payouts to underlying sales, fees and refunds." },
  { number: 4, name: "Production", owner: "VP of Production",
    metric: "Accepted deliverables actually delivered", unit: "count", basis: "delivered",
    source: "Products and delivery evidence", href: "/products",
    rule: "Count an accepted title and version once when it reaches the intended recipient. Separate releases, member deliveries and external playtests." },
  { number: 5, name: "Qualifications", owner: "VP of Quality",
    metric: "Corrections verified effective", unit: "count", basis: "verified",
    source: "Executive correction register", href: "/reports",
    rule: "Count a distinct case when independent original and fresh checks pass. Track open cases and recurrence separately." },
  { number: 6, name: "Public", owner: "VP of Community",
    metric: "First-time purchasers", unit: "count", basis: "unique first purchases",
    source: "Settled payments and purchase history", href: "/orders",
    rule: "Count the earliest positive settled purchase per identifiable studio customer. Keep unresolved identities pending and restate later reversals." },
  { number: 7, name: "Executive", owner: "President",
    metric: "Priority milestones achieved on time", unit: "ratio", basis: "achieved / due",
    source: "AdminScale milestones and acceptance evidence", href: "https://adminscale.reganwater.com/scales",
    rule: "Compare the accepted result with the original due date. Record deferrals, cancellations and scope changes separately." },
] as const;

const day = z.iso.date();
const label = z.string().trim().min(1).max(120);
const detail = z.string().trim().min(1).max(1100);
const safeHref = z.string().max(400).refine((value) => {
  if (/^\/[a-z0-9]/i.test(value) && !value.includes("\\")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
});
const evidence = z.strictObject({
  label,
  href: safeHref.optional(),
  reference: z.string().trim().min(1).max(140),
  date: day,
});
const metric = z.strictObject({
  start: day,
  end: day,
  state: z.enum(["pending", "partial", "measured"]),
  numerator: z.number().int().min(0).max(100_000_000).nullable(),
  denominator: z.number().int().min(0).max(100_000_000).nullable(),
  note: detail,
  evidence: z.array(evidence).max(5),
});
const row = z.strictObject({
  division: z.number().int().min(1).max(7),
  metric,
  produced: detail.nullable(),
  due: z.strictObject({
    action: detail,
    owner: label,
    date: day.nullable(),
    state: z.enum(["scheduled", "proposed", "blocked"]),
    href: safeHref.optional(),
    reference: label.optional(),
  }),
  evidence: z.array(evidence).max(6),
});

/**
 * Validates a reviewed Sixsmith Games evidence packet. Counts require a dated
 * source and a closed Tampa period. Incomplete evidence is represented explicitly.
 */
export const scorecardSchema = z.strictObject({
  version: z.literal(1),
  company: z.literal("sixsmith-games"),
  reportDate: day,
  reviewedAt: z.iso.datetime({ offset: true }),
  board: safeHref.optional(),
  divisions: z.array(row).length(7),
}).superRefine((packet, ctx) => {
  if (new Set(packet.divisions.map((item) => item.division)).size !== 7) {
    ctx.addIssue({ code: "custom", path: ["divisions"], message: "Include each division once." });
  }
  for (const [i, item] of packet.divisions.entries()) {
    const m = item.metric;
    const scope = closedPeriod(packet.reportDate, item.division === 2);
    const isRatio = item.division === 1 || item.division === 2 || item.division === 3 || item.division === 7;
    const knownValue = m.numerator !== null || m.denominator !== null;
    const invalid = m.start !== scope.start || m.end !== scope.end
      || (m.state === "pending" && knownValue)
      || (m.state !== "pending" && (!knownValue || m.evidence.length === 0))
      || (m.state === "measured" && (m.numerator === null || (isRatio && m.denominator === null)))
      || (!isRatio && m.denominator !== null)
      || (m.numerator !== null && m.denominator !== null && m.numerator > m.denominator)
      || (item.produced !== null && item.evidence.length === 0)
      || (item.due.state === "scheduled" && item.due.date === null);
    if (invalid) {
      ctx.addIssue({ code: "custom", path: ["divisions", i], message: "Check the period, counts, coverage and evidence." });
    }
  }
});

export type Scorecard = z.infer<typeof scorecardSchema>;
export type DivisionResult = Scorecard["divisions"][number];

/** Returns today's date in the studio's operating timezone, independent of the Worker region. */
export function tampaDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

/** Finds the latest full calendar month or Monday–Sunday week using date-only arithmetic. */
export function closedPeriod(asOf: string, monthly: boolean) {
  const [year, month, day] = asOf.split("-").map(Number);
  const end = new Date(Date.UTC(year, month - 1, day));
  if (monthly) end.setUTCDate(0);
  else end.setUTCDate(end.getUTCDate() - ((end.getUTCDay() + 6) % 7) - 1);
  const start = new Date(end);
  start.setUTCDate(monthly ? 1 : end.getUTCDate() - 6);
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

/** Shows an honest zero, incomplete source, or rate and denominator with their meaning intact. */
export function metricLabel(result: DivisionResult["metric"], unit: (typeof DIVISIONS)[number]["unit"]) {
  if (result.state === "pending") return "Pending";
  const { numerator, denominator } = result;
  if (result.state === "partial") return numerator === null ? "Partial evidence" : numerator + " reported";
  if (unit === "count") return String(numerator);
  if (denominator === 0) return unit === "churn" ? "N/A · no opening customers" : "None due";
  if (unit === "churn") {
    return (((numerator ?? 0) / (denominator ?? 1)) * 100).toLocaleString("en-US", { maximumFractionDigits: 1 }) + "%";
  }
  return numerator + " / " + denominator;
}
