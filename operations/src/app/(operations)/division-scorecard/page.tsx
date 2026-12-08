import type { Metadata } from "next";
import Link from "next/link";
import { BillingEvidence, DivisionResults, DivisionScorecardOverview } from "@/components/operations/division-scorecard";
import styles from "@/components/operations/division-scorecard.module.css";
import { PageHeading } from "@/components/operations/ui";
import { getLiveOperationsSnapshot } from "@/lib/operations/live-snapshot";
import { readScorecard } from "@/lib/scorecard/store";
import { importDivisionEvidence } from "./actions";

export const metadata: Metadata = { title: "Division Scorecard" };

const IMPORT_MESSAGES: Record<string, string> = {
  saved: "Evidence published to the scorecard.",
  duplicate: "This reviewed packet is already on the scorecard.",
  conflict: "This report revision already exists with different evidence. Publish a newly reviewed revision.",
  invalid: "The file is not a valid reviewed Sixsmith Games scorecard.",
  unavailable: "The evidence could not be saved. Existing reports are preserved. Try again when storage is available.",
};

/** Runs the owner-only scorecard, including native Operations evidence and reviewed executive reports. */
export default async function DivisionScorecardPage({ searchParams }: { searchParams: Promise<{ import?: string }> }) {
  const data = await readScorecard();
  const params = await searchParams;
  const message = params.import && Object.hasOwn(IMPORT_MESSAGES, params.import) ? IMPORT_MESSAGES[params.import] : "";
  const snapshot = data.isPreview ? null : await getLiveOperationsSnapshot().catch(() => null);
  return (
    <>
      <PageHeading
        title="Division Scorecard"
        description="What’s due, what was produced, and who owns the next action."
        actions={data.reports[0]?.board ? <Link href={data.reports[0].board}>Sixsmith Games org board</Link> : undefined}
      />
      {message && <p className={styles.notice} role="status">{message}</p>}
      <DivisionScorecardOverview data={data} detailed />
      <DivisionResults data={data} />
      {!data.isPreview && <BillingEvidence snapshot={snapshot} />}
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
