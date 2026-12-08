import Link from "next/link";
import { ArrowRight, CalendarClock } from "lucide-react";
import { StatusBadge } from "@/components/operations/ui";
import { closedPeriod, DIVISIONS, metricLabel, tampaDate, type DivisionResult } from "@/lib/scorecard/model";
import type { FinanceMetric } from "@/lib/scorecard/finance-model";
import type { ScorecardRead } from "@/lib/scorecard/store";
import type { StripeHistory } from "@/lib/scorecard/stripe-history";
import styles from "./division-scorecard.module.css";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

function shortDate(value: string) {
  return dateFormat.format(new Date(value + "T12:00:00Z"));
}

function dueBadge(due: DivisionResult["due"], today: string) {
  if (due.state === "blocked") {
    const overdue = due.date !== null && due.date < today;
    return <StatusBadge tone={overdue ? "red" : "orange"}>{overdue ? "Blocked · overdue" : "Blocked"}</StatusBadge>;
  }
  if (due.state === "proposed") return <StatusBadge tone="slate">Proposed</StatusBadge>;
  if (!due.date) return null;
  if (due.date < today) return <StatusBadge tone="red">Overdue</StatusBadge>;
  if (due.date === today) return <StatusBadge tone="orange">Due today</StatusBadge>;
  return null;
}

/** Shows the nearest owned commitments on the main dashboard and in the full scorecard. */
export function DivisionScorecardOverview({ data, detailed = false }: { data: ScorecardRead; detailed?: boolean }) {
  const latest = data.reports[0];
  const today = tampaDate();
  const due = (latest?.divisions ?? []).filter((row) => row.due.date && row.due.state !== "proposed")
    .sort((a, b) => (a.due.date ?? "").localeCompare(b.due.date ?? "") || a.division - b.division);

  return (
    <section className={styles.overview} aria-labelledby="division-overview">
      <div className={styles.overviewHeader}>
        <div>
          <h2 id="division-overview">{detailed ? "Due next" : "Division scorecard"}</h2>
          <p>{latest ? "Latest reviewed report · " + shortDate(latest.reportDate) : "Seven divisions · Tampa reporting periods"}</p>
        </div>
        {!detailed && <Link href="/division-scorecard">Open scorecard <ArrowRight aria-hidden size={16} /></Link>}
      </div>
      {due.length > 0 ? (
        <ul className={styles.dueList}>
          {due.slice(0, detailed ? 7 : 3).map((row) => (
            <li key={row.division}>
              <CalendarClock aria-hidden size={17} />
              <div>
                <Link href={(detailed ? "" : "/division-scorecard") + "#division-" + row.division}>
                  {row.due.reference ? row.due.reference + " · " : ""}{row.due.action}
                </Link>
                <small>{row.due.owner} · {shortDate(row.due.date!)}</small>
              </div>
              {dueBadge(row.due, today)}
            </li>
          ))}
        </ul>
      ) : <p className={styles.empty}>{data.state === "unavailable" ? "Scorecard storage is unavailable." : latest ? "The reviewed report has no scheduled dates. Proposed and undated actions are listed by division." : "Waiting for the first reviewed report."}</p>}
    </section>
  );
}

/** Renders seven division results, separating closed-period metrics from current accomplishments. */
export function DivisionResults({ data, financeMetrics = [] }: { data: ScorecardRead; financeMetrics?: FinanceMetric[] }) {
  const latest = data.reports[0];
  const today = tampaDate();
  return (
    <div className={styles.grid} aria-label="Seven division results">
      {DIVISIONS.map((division) => {
        const row = latest?.divisions.find((item) => item.division === division.number);
        const current = closedPeriod(today, division.number === 2);
        const finance = financeMetrics.find((item) => item.division === division.number && item.metric.end === current.end);
        const metric = finance?.metric ?? row?.metric;
        const period = metric ?? current;
        const history = [...financeMetrics, ...data.reports.flatMap((report) => report.divisions)];
        const prior = history.filter((item) => item.division === division.number && item.metric.end < period.start && item.metric.state === "measured")
          .sort((a, b) => b.metric.end.localeCompare(a.metric.end))[0];
        const metricCurrent = period.end === current.end;
        return (
          <article className={styles.card} id={"division-" + division.number} key={division.number}>
            <header className={styles.cardHeader}>
              <div>
                <span>Division {division.number}</span>
                <h2>{division.name}</h2>
                <p>{division.owner}</p>
              </div>
              {metric && !metricCurrent ? <StatusBadge tone="orange">Earlier period</StatusBadge> :
                <StatusBadge tone={metric?.state === "measured" ? "green" : metric?.state === "partial" ? "orange" : "slate"}>
                  {metric?.state === "measured" ? "Measured" : metric?.state === "partial" ? "Partial" : "Pending"}
                </StatusBadge>}
            </header>
            <div className={styles.measure}>
              <p>{division.metric}</p>
              <strong>{metric ? metricLabel(metric, division.unit) : "Pending"}</strong>
              {metric?.numerator !== null && metric?.numerator !== undefined && metric?.denominator !== null && division.unit === "churn" &&
                <span>{metric.numerator} lost / {metric.denominator} opening customers</span>}
              {division.unit === "ratio" && <span>{division.basis}</span>}
              <small>{shortDate(period.start)} to {shortDate(period.end)} · {division.number === 2 ? "Monthly" : "Weekly"}</small>
              {finance && <small>Reviewed financial evidence · {shortDate(tampaDate(new Date(finance.reviewedAt)))}</small>}
              {metric && metric.state !== "measured" && <small>{metric.note}</small>}
            </div>
            <div className={styles.work}>
              <div><h3>Produced</h3><p>{row?.produced ?? "Awaiting dated production evidence."}</p></div>
              <div>
                <h3>Next action</h3>
                <p>{row?.due.action ?? "Confirm the latest result and the next dated commitment."}</p>
                <small>{row?.due.owner ?? division.owner} · {row?.due.date ? shortDate(row.due.date) : "Date pending"}</small>
                {row && dueBadge(row.due, today)}
                {row?.due.href && <Link href={row.due.href}>{row.due.reference ?? "Open work source"}</Link>}
              </div>
            </div>
            <details className={styles.evidence}>
              <summary>Evidence and counting rule</summary>
              <p>{division.rule}</p>
              {metric?.state === "measured" && <p>{metric.note}</p>}
              {prior && <p>Prior available period ending {shortDate(prior.metric.end)} · {metricLabel(prior.metric, division.unit)}</p>}
              <ul>
                {[...new Map([...(metric?.evidence ?? []), ...(row?.evidence ?? [])].map((entry) => [entry.reference + entry.date, entry])).values()].map((entry) => (
                  <li key={entry.reference + entry.date}>
                    {entry.href ? <Link href={entry.href}>{entry.label}</Link> : <span>{entry.label}</span>}
                    <small>{entry.reference} · {shortDate(entry.date)}</small>
                  </li>
                ))}
              </ul>
              <Link href={division.href}>{division.source}</Link>
            </details>
          </article>
        );
      })}
    </div>
  );
}

/** Shows period-specific read-only billing evidence and links to each supporting workspace. */
export function BillingEvidence({ stripe }: { stripe: StripeHistory | null }) {
  const sources = [stripe?.subscriptions, stripe?.settlements, stripe?.payouts];
  const connected = sources.every((source) => source?.complete);
  const status = connected ? "Stripe connected" : sources.some(Boolean) ? "Stripe partial" : "Stripe unavailable";
  function label(source: StripeHistory["subscriptions"] | undefined, scope: string) {
    if (!source) return "Source pending";
    return (source.complete ? "" : "At least ") + source.count + " " + scope;
  }
  return (
    <section className={styles.overview} aria-labelledby="billing-evidence">
      <div className={styles.overviewHeader}>
        <div>
          <h2 id="billing-evidence">Billing evidence</h2>
          <p>{stripe ? "Payments and payouts from " + shortDate(stripe.week.start) + " to " + shortDate(stripe.week.end) : "Historical source checks"}</p>
        </div>
        <StatusBadge tone={connected ? "green" : "orange"}>{status}</StatusBadge>
      </div>
      <div className={styles.sources}>
        <Link href="/subscriptions/reconciliation">Subscriptions <span>{label(stripe?.subscriptions, "Stripe subscriptions across all statuses")}</span></Link>
        <Link href="/orders">Payments <span>{label(stripe?.settlements, "positive Stripe payments available in balance")}</span></Link>
        <Link href="/accounting">Payouts <span>{label(stripe?.payouts, "Stripe payouts created")}</span></Link>
      </div>
      <p className={styles.empty}>The division cards show reviewed Patreon and other channel records, customer matches, and the bank statement close as each period is verified.</p>
    </section>
  );
}
