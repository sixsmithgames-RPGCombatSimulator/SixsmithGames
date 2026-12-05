export const ANALYTICS_RANGES = {
  "7d": { days: 7, label: "7 days" },
  "30d": { days: 30, label: "30 days" },
  "90d": { days: 90, label: "90 days" },
} as const;

export type AnalyticsRange = keyof typeof ANALYTICS_RANGES;

/** Selects a supported reporting window, defaulting to 30 days for unknown values. */
export function resolveAnalyticsRange(value: string | string[] | undefined): AnalyticsRange {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate && Object.hasOwn(ANALYTICS_RANGES, candidate)
    ? (candidate as AnalyticsRange)
    : "30d";
}

const easternMonth = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
});
const easternOffset = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  timeZoneName: "longOffset",
});
const easternMonthLabel = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "long",
});

/** Returns Clerk's exclusive filters for the current Eastern calendar month through the report time. */
export function getSignupWindow(now: Date) {
  const parts = easternMonth.formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const midnight = `${year}-${month}-01T00:00:00`;
  // Eastern time transitions happen later than midnight, even when the first is a Sunday.
  const offset = easternOffset.formatToParts(new Date(`${midnight}Z`))
    .find((part) => part.type === "timeZoneName")?.value.slice(3);
  if (!year || !month || !offset) throw new Error("Cannot resolve the Eastern reporting month.");
  return {
    label: easternMonthLabel.format(now),
    createdAtAfter: Date.parse(`${midnight}${offset}`) - 1,
    createdAtBefore: now.getTime() + 1,
  };
}

interface EngagementEvent {
  eventName: string;
  sessionId: string | null;
  engagementSeconds: number | null;
}

/** Summarizes visible time, using only consented tabs with timing samples in the session average. */
export function summarizeEngagement(rows: EngagementEvent[]) {
  const observedSessions = new Set<string>();
  const secondsBySession = new Map<string, number>();
  let engagedPageExits = 0;
  let totalActiveSeconds = 0;

  for (const { eventName, sessionId, engagementSeconds } of rows) {
    if (sessionId) observedSessions.add(sessionId);
    if (eventName !== "page_engaged" || engagementSeconds === null || engagementSeconds <= 0) continue;
    engagedPageExits += 1;
    totalActiveSeconds += engagementSeconds;
    if (sessionId) {
      secondsBySession.set(sessionId, (secondsBySession.get(sessionId) ?? 0) + engagementSeconds);
    }
  }

  const sessionActiveSeconds = [...secondsBySession.values()].reduce((sum, seconds) => sum + seconds, 0);
  return {
    consentedSessions: observedSessions.size,
    engagedPageExits,
    averageActiveSeconds: engagedPageExits ? Math.round(totalActiveSeconds / engagedPageExits) : null,
    timedConsentedSessions: secondsBySession.size,
    averageSessionActiveSeconds: secondsBySession.size
      ? Math.round(sessionActiveSeconds / secondsBySession.size)
      : null,
  };
}
