import assert from "node:assert/strict";
import { test } from "node:test";
import { getSignupWindow, resolveAnalyticsRange, summarizeEngagement } from "../../src/lib/integrations/analytics-metrics";

test("analytics uses a supported range and defaults to 30 days for unrecognized queries", () => {
  assert.equal(resolveAnalyticsRange("7d"), "7d");
  assert.equal(resolveAnalyticsRange(["90d", "7d"]), "90d");
  assert.equal(resolveAnalyticsRange("constructor"), "30d");
  assert.equal(resolveAnalyticsRange(undefined), "30d");
});

test("Clerk month-to-date uses Eastern midnight before the fall clock change and at the December boundary", () => {
  const beforeDecember = new Date("2026-12-01T04:59:59.999Z");
  assert.deepEqual(getSignupWindow(beforeDecember), {
    label: "November 2026",
    createdAtAfter: Date.parse("2026-11-01T04:00:00.000Z") - 1,
    createdAtBefore: Date.parse("2026-12-01T05:00:00.000Z"),
  });
  const afterMidnight = getSignupWindow(new Date("2026-12-01T05:00:00.000Z"));
  assert.equal(afterMidnight.label, "December 2026");
  assert.equal(afterMidnight.createdAtAfter, Date.parse("2026-12-01T04:59:59.999Z"));
});

test("session time sums page samples by consented tab and reports the measured share", () => {
  const rows = [
    { eventName: "page_engaged", sessionId: "one", engagementSeconds: 10 },
    { eventName: "page_engaged", sessionId: "one", engagementSeconds: 30 },
    { eventName: "page_engaged", sessionId: "two", engagementSeconds: 20 },
    { eventName: "page_engaged", sessionId: null, engagementSeconds: 60 },
    { eventName: "page_view", sessionId: "untimed", engagementSeconds: null },
  ];
  assert.deepEqual(summarizeEngagement(rows), {
    consentedSessions: 3,
    engagedPageExits: 4,
    averageActiveSeconds: 30,
    timedConsentedSessions: 2,
    averageSessionActiveSeconds: 30,
  });
  assert.equal(summarizeEngagement(rows.slice(-1)).averageSessionActiveSeconds, null);
});
