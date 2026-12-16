import "server-only";
import { growthEnabled } from "./release";
import { checkGrowth, setupGrowth } from "./setup";
import { eq } from "drizzle-orm";
import { getDatabase } from "@/db/client";
import { GROWTH_BOARD } from "@/db/growth";
import { requireAuthorizedOperationsUser } from "@/lib/auth/authorized-user";
import { readFinanceMetrics } from "@/lib/scorecard/finance-store";
import { closedPeriod, tampaDate } from "@/lib/scorecard/model";
import { approved, empty, transition, type Board } from "./model";
import { commitQuery, trafficQuery } from "./queries";

async function current() {
  const [row] = await getDatabase()
    .select()
    .from(GROWTH_BOARD)
    .where(eq(GROWTH_BOARD.key, "studio"))
    .limit(1);
  if (!row) return empty();
  if (row.payload.version !== 1 || row.revision !== row.payload.revision)
    throw Error("Incompatible board");
  return row.payload;
}
export type Report = {
  board: Board;
  today: string;
  preview: boolean;
  finance: string[];
  traffic: string[];
  checked: string;
  coverage: boolean;
};

/** Read only the installation state under the existing owner session. */
export async function installation() {
  const owner = await requireAuthorizedOperationsUser();
  if (owner.isPreview || !growthEnabled()) return "disabled";
  try {
    const status = (
      await getDatabase().execute<{ installed: boolean; ready: boolean }>(
        checkGrowth,
      )
    ).rows[0];
    return !status?.ready
      ? "unavailable"
      : status.installed
        ? "ready"
        : "initial";
  } catch {
    return "unavailable";
  }
}

/** Run only the reviewed, additive DDL on an explicit owner POST. */
export async function initializeGrowth() {
  if ((await installation()) !== "initial") return false;
  try {
    await getDatabase().execute(setupGrowth);
    await current();
    return true;
  } catch {
    return false;
  }
}

/** Preview is isolated. Connected reports use only stored aggregates and never trigger sync. */
export async function readGrowth(): Promise<Report | null> {
  const owner = await requireAuthorizedOperationsUser();
  const now = new Date(),
    today = tampaDate(now),
    checked = now.toISOString();
  if (owner.isPreview) {
    const board = empty();
    board.briefs.push({
      type: "brief",
      reference: "Fictional review",
      verified: true,
      expires: today,
      at: checked,
    });
    board.items.push({
      id: "sample",
      observed: today,
      checked: today,
      source: "owned",
      url: "https://www.sixsmithgames.com/",
      summary:
        "How can I prepare an encounter without losing track of the turn order?",
      fit: "verified",
      intent: "problem",
      policy: "help only",
      rules: "Fictional example · no links",
      useful: true,
      status: "open",
      scope: 1,
      versions: [],
      suggestions: [],
      permitted: true,
    });
    return {
      board,
      today,
      preview: true,
      checked,
      finance: ["Preview · no payment data"],
      traffic: [],
      coverage: false,
    };
  }
  if (!growthEnabled()) return null;
  try {
    const board = await current(),
      f = await readFinanceMetrics();
    let coverage = false;
    const finance = ([6, 2] as const).map((d) => {
      const end = closedPeriod(today, d === 2).end;
      const entry = f.metrics.find(
        (x) => x.division === d && x.metric.end === end,
      );
      const m = entry?.metric;
      if (d === 6) coverage = m?.state === "measured";
      const value =
        m?.state === "measured"
          ? d === 6
            ? String(m.numerator)
            : m.denominator === 0
              ? "0 lost · rate N/A"
              : m.numerator + " / " + m.denominator + " lost"
          : f.unavailable
            ? "unavailable"
            : "pending";
      return (
        (d === 6 ? "D6 first purchases" : "D2 paid churn") +
        " · through " +
        end +
        " · " +
        value +
        (entry ? " · reviewed " + entry.reviewedAt : "")
      );
    });
    const traffic: string[] = [],
      code = board.plans.at(-1)?.code;
    if (code)
      try {
        const rows = await getDatabase().execute<{
          event: string;
          total: number;
          recent: number;
          prior: number;
          latest: string;
        }>(trafficQuery(code));
        for (const r of rows.rows)
          traffic.push(
            r.event +
              " · " +
              r.recent +
              " / " +
              r.prior +
              " / " +
              r.total +
              " · last matched " +
              r.latest,
          );
      } catch {
        traffic.push("Website ledger unavailable");
      }
    return {
      board,
      today,
      preview: false,
      finance,
      traffic,
      checked,
      coverage,
    };
  } catch {
    return null;
  }
}

/** Re-read the owner and current revision at copy time, including across tabs and Eastern midnight. */
export async function copyCurrent(
  revision: number,
  id: string,
  version: string,
) {
  const owner = await requireAuthorizedOperationsUser();
  if (owner.isPreview || !growthEnabled()) return null;
  const board = await current();
  const item = board.items.find((o) => o.id === id);
  if (!item || revision !== board.revision) return null;
  const valid = approved(board, item, tampaDate());
  return valid && valid.id === version ? valid.body : null;
}

/** Authorize before decoding any import. Optimistic concurrency also protects simultaneous tabs. */
export async function saveGrowth(revision: number, raw: string) {
  const owner = await requireAuthorizedOperationsUser();
  if (owner.isPreview || !growthEnabled()) return "Read only";
  if (typeof raw !== "string" || new TextEncoder().encode(raw).length > 16384)
    return "Limit input to 16 KiB.";
  try {
    const board = await current();
    const change = await transition(board, JSON.parse(raw));
    if (change.replay) return "Already imported";
    if (board.revision !== revision)
      return "Refresh before editing this version.";
    const result = await getDatabase().execute(
      commitQuery(change, owner.clerkUserId),
    );
    return result.rows.length
      ? "Saved"
      : "Refresh before editing this version.";
  } catch (e) {
    return e instanceof Error &&
      [
        "Check eligibility and publish-by date.",
        "Write the practical tip only. Product language is appended from the brief.",
        "A link needs verified permission and a current campaign.",
        "Revise first.",
        "Missing decision or invalid time.",
      ].includes(e.message)
      ? e.message
      : "Could not save. Check the public link, duplicate records, dates, permissions and plain text. Refresh to confirm storage.";
  }
}
