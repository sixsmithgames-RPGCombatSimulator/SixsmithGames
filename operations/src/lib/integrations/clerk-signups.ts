import "server-only";

import { clerkClient } from "@clerk/nextjs/server";
import { getSignupWindow } from "@/lib/integrations/analytics-metrics";

export interface ClerkSignupsSnapshot {
  month: string;
  count: number | null;
}

/** Reads only the published Clerk total for creations within the Eastern month; failures stay unavailable. */
export async function getClerkSignupsSnapshot(now = new Date()): Promise<ClerkSignupsSnapshot> {
  const { label, ...filters } = getSignupWindow(now);
  try {
    const client = await clerkClient();
    // totalCount covers the filtered query; Operations never displays or stores this one returned row.
    const { totalCount } = await client.users.getUserList({ ...filters, limit: 1 });
    return { month: label, count: Number.isSafeInteger(totalCount) && totalCount >= 0 ? totalCount : null };
  } catch {
    return { month: label, count: null };
  }
}

/** Returns a labeled fixture without contacting the live account from preview mode. */
export function getPreviewClerkSignupsSnapshot(now = new Date()): ClerkSignupsSnapshot {
  return { month: getSignupWindow(now).label, count: 4 };
}
