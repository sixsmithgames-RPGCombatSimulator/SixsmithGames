import "server-only";

import { sql } from "drizzle-orm";
import { getDatabase } from "@/db/client";
import { requireAuthorizedOperationsUser } from "@/lib/auth/authorized-user";
import type { FinanceMetric } from "./finance-model";

/** Reads financial close revisions under the existing Operations owner session. */
export async function readFinanceMetrics(): Promise<{ metrics: FinanceMetric[]; unavailable: boolean }> {
  const owner = await requireAuthorizedOperationsUser();
  if (owner.isPreview) return { metrics: [], unavailable: false };
  try {
    const db = getDatabase();
    const table = await db.execute<{ available: boolean }>(
      sql`SELECT to_regclass('division_scorecard_finance') IS NOT NULL AS available`,
    );
    if (!table.rows[0]?.available) return { metrics: [], unavailable: false };
    const rows = await db.execute<{ payload: FinanceMetric }>(
      sql`SELECT payload FROM division_scorecard_finance ORDER BY period_end DESC, reviewed_at DESC LIMIT 150`,
    );
    return { metrics: rows.rows.map((row) => row.payload), unavailable: false };
  } catch {
    return { metrics: [], unavailable: true };
  }
}

/** Retains a dated aggregate and its source references. Individual payment and statement rows are discarded. */
export async function saveFinanceMetric(value: FinanceMetric): Promise<"saved" | "duplicate" | "conflict"> {
  const owner = await requireAuthorizedOperationsUser();
  if (owner.isPreview) throw new Error("Preview cannot import finance evidence.");
  const db = getDatabase();
  await db.execute(sql`CREATE TABLE IF NOT EXISTS division_scorecard_finance (
    kind text NOT NULL,
    period_end date NOT NULL,
    reviewed_at timestamptz NOT NULL,
    published_at timestamptz NOT NULL DEFAULT now(),
    published_by text NOT NULL,
    payload jsonb NOT NULL,
    PRIMARY KEY (kind, period_end, reviewed_at)
  )`);
  const body = JSON.stringify(value);
  const inserted = await db.execute(
    sql`INSERT INTO division_scorecard_finance (kind, period_end, reviewed_at, published_by, payload)
        VALUES (${value.kind}, ${value.metric.end}::date, ${value.reviewedAt}::timestamptz, ${owner.clerkUserId}, ${body}::jsonb)
        ON CONFLICT (kind, period_end, reviewed_at) DO NOTHING RETURNING kind`,
  );
  if (inserted.rows.length) return "saved";
  const old = await db.execute<{ same: boolean }>(
    sql`SELECT payload = ${body}::jsonb AS same FROM division_scorecard_finance
        WHERE kind = ${value.kind} AND period_end = ${value.metric.end}::date AND reviewed_at = ${value.reviewedAt}::timestamptz`,
  );
  return old.rows[0]?.same ? "duplicate" : "conflict";
}
