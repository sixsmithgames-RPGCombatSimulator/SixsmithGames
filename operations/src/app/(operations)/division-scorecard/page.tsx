import type { Metadata } from "next";
import Link from "next/link";
import { BillingEvidence, DivisionResults, DivisionScorecardOverview } from "@/components/operations/division-scorecard";
import styles from "@/components/operations/division-scorecard.module.css";
import { PageHeading } from "@/components/operations/ui";
import { readFinanceMetrics } from "@/lib/scorecard/finance-store";
import { readScorecard } from "@/lib/scorecard/store";
import { readStripeHistory } from "@/lib/scorecard/stripe-history";
import { importDivisionEvidence, importFinanceEvidence } from "./actions";

export const metadata: Metadata = { title: "Division Scorecard" };

const IMPORT_MESSAGES: Record<string, string> = {
  saved: "Evidence published to the scorecard.",
  duplicate: "This reviewed packet is already on the scorecard.",
  conflict: "This report revision already exists with different evidence. Publish a newly reviewed revision.",
  invalid: "The file is not a valid reviewed Sixsmith Games scorecard.",
  unavailable: "The evidence could not be saved. Existing reports are preserved. Try again when storage is available.",
};

const FINANCE_MESSAGES: Record<string, string> = {
  saved: "Reviewed financial evidence published.",
  duplicate: "This financial evidence is already on the scorecard.",
  conflict: "This review date already has a different result. Use the date of the revised review.",
  invalid: "The file has an invalid format, reporting period, or evidence record.",
  unavailable: "Financial evidence storage is unavailable. Previous reviews are preserved.",
};

/** Runs the owner-only scorecard, including native Operations evidence and reviewed executive reports. */
export default async function DivisionScorecardPage({ searchParams }: {
  searchParams: Promise<{ import?: string; finance?: string }>;
}) {
  const [data, financial, stripe, params] = await Promise.all([
    readScorecard(), readFinanceMetrics(), readStripeHistory(), searchParams,
  ]);
  const message = params.import && Object.hasOwn(IMPORT_MESSAGES, params.import) ? IMPORT_MESSAGES[params.import] : "";
  const financeMessage = params.finance && Object.hasOwn(FINANCE_MESSAGES, params.finance) ? FINANCE_MESSAGES[params.finance] : "";
  return (
    <>
      <PageHeading
        title="Division Scorecard"
        description="What’s due, what was produced, and who owns the next action."
        actions={data.reports[0]?.board ? <Link href={data.reports[0].board}>Sixsmith Games org board</Link> : undefined}
      />
      {message && <p className={styles.notice} role="status">{message}</p>}
      {(financeMessage || financial.unavailable) && (
        <p className={styles.notice} role="status">{financeMessage || FINANCE_MESSAGES.unavailable}</p>
      )}
      <DivisionScorecardOverview data={data} detailed />
      <DivisionResults data={data} financeMetrics={financial.metrics} />
      {!data.isPreview && <BillingEvidence stripe={stripe} />}
      {!data.isPreview && (
        <details className={styles.import}>
          <summary>Import reviewed financial evidence</summary>
          <form action={importFinanceEvidence}>
            <p>Use a reviewed JSON file for paid access, settled purchase history, or a reconciled statement close.</p>
            <label htmlFor="finance-packet">Financial evidence JSON</label>
            <input id="finance-packet" name="finance-packet" type="file" accept="application/json,.json" required />
            <button className="button button-primary" type="submit">Publish financial evidence</button>
          </form>
        </details>
      )}
      {!data.isPreview && (
        <details className={styles.import}>
          <summary>Import reviewed evidence</summary>
          <form action={importDivisionEvidence}>
            <label htmlFor="scorecard-packet">Executive scorecard JSON</label>
            <input id="scorecard-packet" name="packet" type="file" accept="application/json,.json" required />
            <button className="button button-primary" type="submit">Publish evidence</button>
          </form>
        </details>
      )}
    </>
  );
}
