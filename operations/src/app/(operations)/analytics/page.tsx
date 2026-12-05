import type { Metadata } from "next";
import { AnalyticsWorkspace } from "@/components/operations/analytics-workspace";
import { requireAuthorizedOperationsUser } from "@/lib/auth/authorized-user";
import { resolveAnalyticsRange } from "@/lib/integrations/analytics-metrics";
import { getClerkSignupsSnapshot, getPreviewClerkSignupsSnapshot } from "@/lib/integrations/clerk-signups";
import {
  getFirstPartyWebAnalyticsSnapshot,
  getPreviewFirstPartyWebAnalyticsSnapshot,
} from "@/lib/integrations/first-party-web-analytics";

export const metadata: Metadata = {
  title: "Analytics",
  description: "Private aggregate acquisition and website analytics for Sixsmith Games Operations.",
};

interface AnalyticsPageProps {
  searchParams: Promise<{ range?: string | string[] }>;
}

/**
 * Purpose: Serves the authorized, source-backed Phase 1 Analytics workspace.
 * Parameters: searchParams contains the bounded 7, 30, or 90 day reporting range.
 * Returns: A first-class analytics report with truthful provider and preview states.
 * Side effects: Enforces owner authorization before reading the website ledger and Clerk.
 */
export default async function AnalyticsPage({ searchParams }: AnalyticsPageProps) {
  const user = await requireAuthorizedOperationsUser();
  const range = resolveAnalyticsRange((await searchParams).range);
  const [snapshot, signups] = user.isPreview
    ? [
        getPreviewFirstPartyWebAnalyticsSnapshot(range),
        getPreviewClerkSignupsSnapshot(),
      ]
    : await Promise.all([
        getFirstPartyWebAnalyticsSnapshot(range),
        getClerkSignupsSnapshot(),
      ]);

  return <AnalyticsWorkspace snapshot={snapshot} signups={signups} />;
}
