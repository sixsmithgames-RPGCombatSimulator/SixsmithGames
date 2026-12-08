import "server-only";

import { sql } from "drizzle-orm";
import { getDatabase } from "@/db/client";
import { requireAuthorizedOperationsUser } from "@/lib/auth/authorized-user";
import { scorecardSchema, type Scorecard } from "./model";

export type ScorecardRead = {
  reports: Scorecard[];
  state: "ready" | "waiting" | "unavailable";
  isPreview: boolean;
};

/** Reads recent append-only scorecards after the same owner check used by Operations data. */
export async function readScorecard(): Promise<ScorecardRead> {
  const viewer = await requireAuthorizedOperationsUser();
  if (viewer.isPreview) return { reports: [], state: "waiting", isPreview: true };

  try {
    const database = getDatabase();
    const catalog = await database.execute<{ exists: boolean }>(
      sql`SELECT to_regclass('division_scorecard_reports') IS NOT NULL AS exists`,
    );
    if (!catalog.rows[0]?.exists) return { reports: [], state: "waiting", isPreview: false };
    const result = await database.execute<{ payload: unknown }>(
      sql`SELECT payload FROM division_scorecard_reports
          ORDER BY report_date DESC, reviewed_at DESC LIMIT 100`,
    );
    const reports = result.rows.map(({ payload }) => scorecardSchema.parse(payload));
    return { reports, state: reports.length ? "ready" : "waiting", isPreview: false };
  } catch {
    return { reports: [], state: "unavailable", isPreview: false };
  }
}

/**
 * Stores one immutable revision of a reviewed evidence packet. The first authorized
 * import adds its own table and never modifies any existing Operations tables.
 */
export async function publishScorecard(packet: Scorecard): Promise<"saved" | "duplicate" | "conflict"> {
  const author = await requireAuthorizedOperationsUser();
  if (author.isPreview) throw new Error("Preview cannot publish evidence.");
  const database = getDatabase();
  await database.execute(sql`CREATE TABLE IF NOT EXISTS division_scorecard_reports (
    report_date date NOT NULL,
    reviewed_at timestamptz NOT NULL,
    published_at timestamptz NOT NULL DEFAULT now(),
    published_by text NOT NULL,
    payload jsonb NOT NULL,
    PRIMARY KEY (report_date, reviewed_at)
  )`);
  const content = JSON.stringify(packet);
  const saved = await database.execute(
    sql`INSERT INTO division_scorecard_reports (report_date, reviewed_at, published_by, payload)
        VALUES (${packet.reportDate}::date, ${packet.reviewedAt}::timestamptz, ${author.clerkUserId}, ${content}::jsonb)
        ON CONFLICT (report_date, reviewed_at) DO NOTHING
        RETURNING report_date`,
  );
  if (saved.rows.length) return "saved";
  const existing = await database.execute<{ identical: boolean }>(
    sql`SELECT payload = ${content}::jsonb AS identical FROM division_scorecard_reports
        WHERE report_date = ${packet.reportDate}::date AND reviewed_at = ${packet.reviewedAt}::timestamptz`,
  );
  return existing.rows[0]?.identical ? "duplicate" : "conflict";
}
