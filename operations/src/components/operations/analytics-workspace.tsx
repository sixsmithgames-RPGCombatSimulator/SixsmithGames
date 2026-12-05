import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Clock3,
  Eye,
  Gamepad2,
  Gauge,
  Link2,
  MousePointerClick,
  Route,
  ShieldCheck,
  Timer,
  UserPlus,
} from "lucide-react";
import { PageHeading, StatusBadge } from "@/components/operations/ui";
import { ANALYTICS_RANGES } from "@/lib/integrations/analytics-metrics";
import type { ClerkSignupsSnapshot } from "@/lib/integrations/clerk-signups";
import {
  type FirstPartyAnalyticsSnapshot,
  type FirstPartyDimensionRow,
  type ReadyFirstPartyAnalyticsSnapshot,
} from "@/lib/integrations/first-party-web-analytics";
import styles from "./analytics-workspace.module.css";

const NUMBER_FORMAT = new Intl.NumberFormat("en-US");
const PERCENT_FORMAT = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
});
const DATE_TIME_FORMAT = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/New_York",
});
const SHORT_DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatNumber(value: number): string {
  return NUMBER_FORMAT.format(value);
}

function formatDateTime(value: string): string {
  return DATE_TIME_FORMAT.format(new Date(value));
}

function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return (current - previous) / previous;
}

function Comparison({ current, previous }: { current: number; previous: number }) {
  const change = percentChange(current, previous);
  if (change === null) return <span className={styles.neutral}>No prior baseline</span>;

  const positive = change >= 0;
  const Icon = positive ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={positive ? styles.positive : styles.negative}>
      <Icon aria-hidden size={14} />
      {PERCENT_FORMAT.format(Math.abs(change))} vs prior period
    </span>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  detail,
  comparison,
}: {
  icon: typeof Eye;
  label: string;
  value: string;
  detail: string;
  comparison?: { current: number; previous: number };
}) {
  return (
    <article className={styles.metric}>
      <span className={styles.metricIcon}><Icon aria-hidden size={20} /></span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
        {comparison ? <Comparison {...comparison} /> : <span className={styles.neutral}>Current period</span>}
        <p>{detail}</p>
      </div>
    </article>
  );
}

function FirstPartyRankingTable({
  rows,
  emptyLabel,
  labelHeading,
}: {
  rows: FirstPartyDimensionRow[];
  emptyLabel: string;
  labelHeading: string;
}) {
  if (rows.length === 0) return <p className={styles.emptyList}>{emptyLabel}</p>;

  return (
    <div className={styles.tableScroll}>
      <table className={styles.rankingTable}>
        <thead><tr><th>{labelHeading}</th><th>Count</th><th>Share</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td><strong>{row.label}</strong><span><i style={{ width: `${Math.min(row.share * 100, 100)}%` }} /></span></td>
              <td>{formatNumber(row.count)}</td>
              <td>{PERCENT_FORMAT.format(row.share)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function formatDuration(seconds: number | null): string {
  if (seconds === null) return "—";
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function FirstPartyTrendChart({ snapshot }: { snapshot: ReadyFirstPartyAnalyticsSnapshot }) {
  const maximum = Math.max(...snapshot.trend.map((point) => Math.max(point.pageviews, point.conversionClicks)), 1);
  const middleIndex = Math.floor((snapshot.trend.length - 1) / 2);

  return (
    <div className={styles.trendChart}>
      <div className={styles.chartLegend}>
        <span><i className={styles.viewsKey} /> Page views</span>
        <span><i className={styles.visitorsKey} /> Conversion clicks</span>
      </div>
      <div
        aria-label={`Daily first-party page views and conversion clicks for the last ${snapshot.rangeLabel}`}
        className={styles.plot}
        role="img"
      >
        {snapshot.trend.map((point, index) => (
          <span className={styles.dayColumn} key={point.date} title={`${point.date}: ${point.pageviews} views, ${point.conversionClicks} conversion clicks`}>
            <i className={styles.dayViews} style={{ height: `${Math.max(2, (point.pageviews / maximum) * 100)}%` }} />
            <i className={styles.dayVisitors} style={{ height: `${Math.max(2, (point.conversionClicks / maximum) * 100)}%` }} />
            {index === 0 || index === middleIndex || index === snapshot.trend.length - 1 ? (
              <small>{SHORT_DATE_FORMAT.format(new Date(`${point.date}T00:00:00Z`))}</small>
            ) : null}
          </span>
        ))}
      </div>
      <ul className="sr-only">
        {snapshot.trend.map((point) => (
          <li key={point.date}>{point.date}: {point.pageviews} page views and {point.conversionClicks} conversion clicks</li>
        ))}
      </ul>
    </div>
  );
}

function FirstPartyUnavailable({ snapshot }: { snapshot: Exclude<FirstPartyAnalyticsSnapshot, ReadyFirstPartyAnalyticsSnapshot> }) {
  return (
    <section className={styles.unavailable}>
      <span className={styles.unavailableIcon}><Activity aria-hidden size={27} /></span>
      <div>
        <span className={styles.kicker}>Operations first-party analytics</span>
        <h2>The aggregate ledger is not available yet</h2>
        <p>{snapshot.message}</p>
        <p className={styles.truthNote}>No sample traffic or false zero is substituted for this source.</p>
      </div>
    </section>
  );
}

function FirstPartyReport({ snapshot }: { snapshot: ReadyFirstPartyAnalyticsSnapshot }) {
  const previous = snapshot.previousTotals;
  const fsgLaunchRate = snapshot.fsg.productPageviews > 0
    ? snapshot.fsg.launchClicks / snapshot.fsg.productPageviews
    : null;

  return (
    <>
      <section className={styles.sourceStrip}>
        <span className={styles.liveMark}><ShieldCheck aria-hidden size={20} /></span>
        <div><small>Primary collection</small><strong>Cookieless aggregate measurement</strong></div>
        <span><Clock3 aria-hidden size={15} /> {snapshot.dataThrough
          ? `Last event ${formatDateTime(snapshot.dataThrough)} ET`
          : "No events in this range"}</span>
        <span><Gauge aria-hidden size={15} /> {snapshot.retentionDays}-day retention</span>
        <span><ShieldCheck aria-hidden size={15} /> No IP, email, or raw user agent stored</span>
      </section>

      <section aria-label="First-party analytics summary" className={styles.metricGrid}>
        <Metric
          icon={Eye}
          label="Public page views"
          value={formatNumber(snapshot.totals.pageviews)}
          detail="First-party events with redacted paths and no anonymous visitor ID"
          comparison={previous ? { current: snapshot.totals.pageviews, previous: previous.pageviews } : undefined}
        />
        <Metric
          icon={MousePointerClick}
          label="Conversion clicks"
          value={formatNumber(snapshot.totals.conversionClicks)}
          detail="Allowlisted launch, pricing, sign-in, and other cataloged CTA actions"
          comparison={previous ? { current: snapshot.totals.conversionClicks, previous: previous.conversionClicks } : undefined}
        />
        <Metric
          icon={Timer}
          label="Average visible time per page"
          value={formatDuration(snapshot.totals.averageActiveSeconds)}
          detail={`${formatNumber(snapshot.totals.engagedPageExits)} page exits reported visible active time`}
        />
        <Metric
          icon={Timer}
          label="Average visible time per consented session"
          value={formatDuration(snapshot.totals.averageSessionActiveSeconds)}
          detail={`${formatNumber(snapshot.totals.timedConsentedSessions)} of ${formatNumber(snapshot.totals.consentedSessions)} consented tabs reported timed page exits`}
        />
      </section>

      <section className={styles.trendPanel}>
        <header className={styles.panelHeader}>
          <div><span className={styles.sectionIcon}><BarChart3 aria-hidden size={18} /></span><div><h2>First-party trend</h2><p>{previous
            ? "Daily public-page views and allowlisted conversion actions (UTC)"
            : `Daily totals (UTC). The prior period extends past the ${snapshot.retentionDays}-day retention window.`}</p></div></div>
          <strong>{formatNumber(snapshot.totals.pageviews)} total views</strong>
        </header>
        <FirstPartyTrendChart snapshot={snapshot} />
      </section>

      <section className={styles.funnelPanel}>
        <header className={styles.panelHeader}>
          <div><span className={styles.sectionIcon}><Gamepad2 aria-hidden size={18} /></span><div><h2>Four Star General acquisition and conversion</h2><p>itch.io → FSG → product page, play, pricing, and sign-in evidence</p></div></div>
          <strong>{fsgLaunchRate === null ? "No product-page baseline" : `${PERCENT_FORMAT.format(fsgLaunchRate)} page-to-play rate`}</strong>
        </header>
        <div className={styles.funnelGrid}>
          <article><span>1</span><small>itch.io-attributed views</small><strong>{formatNumber(snapshot.fsg.itchAttributedPageviews)}</strong></article>
          <article><span>2</span><small>FSG product-page views</small><strong>{formatNumber(snapshot.fsg.productPageviews)}</strong></article>
          <article><span>3</span><small>Play clicks</small><strong>{formatNumber(snapshot.fsg.launchClicks)}</strong></article>
          <article><span>4</span><small>Pricing clicks</small><strong>{formatNumber(snapshot.fsg.pricingClicks)}</strong></article>
          <article><span>5</span><small>Sign-in prompts</small><strong>{formatNumber(snapshot.fsg.signInPrompts)}</strong></article>
        </div>
        <footer>
          Each step counts aggregate activity during the selected period.
        </footer>
      </section>

      <div className={styles.twoColumn}>
        <section className={styles.panel}>
          <header className={styles.panelHeader}><div><span className={styles.sectionIcon}><Link2 aria-hidden size={18} /></span><div><h2>Acquisition sources</h2><p>Page views by UTM tag or referrer. Direct means neither was available.</p></div></div></header>
          <FirstPartyRankingTable rows={snapshot.sources} labelHeading="Source" emptyLabel="No source evidence is available yet." />
        </section>
        <section className={styles.panel}>
          <header className={styles.panelHeader}><div><span className={styles.sectionIcon}><MousePointerClick aria-hidden size={18} /></span><div><h2>Conversion actions</h2><p>Allowlisted semantic clicks across public pages</p></div></div></header>
          <FirstPartyRankingTable rows={snapshot.events} labelHeading="Action" emptyLabel="No conversion actions are available yet." />
        </section>
      </div>

      <div className={styles.twoColumn}>
        <section className={styles.panel}>
          <header className={styles.panelHeader}><div><span className={styles.sectionIcon}><Route aria-hidden size={18} /></span><div><h2>First-party routes</h2><p>Public paths with queries and fragments removed</p></div></div></header>
          <FirstPartyRankingTable rows={snapshot.routes} labelHeading="Route" emptyLabel="No route evidence is available yet." />
        </section>
        <section className={styles.boundaryPanel}>
          <header><ShieldCheck aria-hidden size={21} /><div><h2>Measurement boundary</h2><p>Maximum useful evidence before optional consent</p></div></header>
          <div className={styles.boundaryColumns}>
            <div><strong>Reported now</strong><ul><li>Visit timestamp and public route</li><li>itch.io and campaign attribution</li><li>Allowlisted CTA clicks</li><li>Visible active time per page exit</li><li>Country and device category</li></ul></div>
            <div><strong>Not claimed</strong><ul><li>Anonymous unique visitors</li><li>Anonymous cross-page journeys</li><li>Anonymous people or accounts</li><li>Private product content</li><li>Account attribution without consent</li></ul></div>
          </div>
          <footer><Activity aria-hidden size={16} />PostHog remains deferred. This ledger is provider-independent and Operations-owned.</footer>
        </section>
      </div>
    </>
  );
}

/**
 * Purpose: Renders the first-class Phase 1 acquisition and collection-health workspace.
 * Parameters: snapshots supply authorized web metrics and the Clerk calendar-month count.
 * Returns: Connected analytics, an honest empty state, or an actionable provider state.
 * Side effects: None.
 */
export function AnalyticsWorkspace({
  snapshot,
  signups,
}: {
  snapshot: FirstPartyAnalyticsSnapshot;
  signups: ClerkSignupsSnapshot;
}) {
  const firstPartyReady = snapshot.state === "ready";
  const range = snapshot.range;
  return (
    <>
      <PageHeading
        eyebrow="Acquisition intelligence"
        title="Analytics"
        description="Website traffic, acquisition sources, visible time, and Clerk signups"
        actions={
          <div className={styles.headingActions}>
            <StatusBadge tone={firstPartyReady ? (snapshot.sourceMode === "live" ? "green" : "purple") : "red"}>
              {firstPartyReady
                ? snapshot.sourceMode === "live" ? "First-party ledger live" : "Preview sample"
                : "Ledger unavailable"}
            </StatusBadge>
            <nav aria-label="Analytics date range" className={styles.rangePicker}>
              {Object.entries(ANALYTICS_RANGES).map(([key, definition]) => (
                <Link
                  aria-current={range === key ? "page" : undefined}
                  className={range === key ? styles.activeRange : undefined}
                  href={`/analytics?range=${key}`}
                  key={key}
                >
                  {definition.label}
                </Link>
              ))}
            </nav>
          </div>
        }
      />

      <section aria-label="Clerk signups" className={styles.sourceStrip}>
        <span className={styles.liveMark}><UserPlus aria-hidden size={20} /></span>
        <div><small>New Clerk accounts · {signups.month} to date (Eastern)</small><strong>
          {signups.count === null ? "Clerk count unavailable" : formatNumber(signups.count)}
        </strong></div>
        <span>Shared Sixsmith Games directory</span>
      </section>

      {snapshot.state === "ready"
        ? <FirstPartyReport snapshot={snapshot} />
        : <FirstPartyUnavailable snapshot={snapshot} />}
    </>
  );
}
