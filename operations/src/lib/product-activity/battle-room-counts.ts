import { z } from "zod";

const roomCountsResponse = z.strictObject({
  version: z.literal(1),
  environment: z.enum(["production", "test"]),
  coverageStart: z.iso.date(),
  from: z.iso.date(),
  to: z.iso.date(),
  partialStart: z.iso.datetime().optional(),
  counts: z.strictObject({
    created: z.number().int().nonnegative(),
    used: z.number().int().nonnegative(),
  }).nullable(),
}).refine(({ coverageStart, from, to, counts, partialStart }) =>
  coverageStart <= from && (counts === null ? from >= to : from < to)
  && (!partialStart || (counts !== null && partialStart.slice(0, 10) === from)),
);

export type BattleRoomCountSnapshot =
  | { state: "preview" | "unconfigured" | "unavailable" }
  | { state: "collecting"; coverageStart: string }
  | { state: "ready"; from: string; to: string; created: number; used: number; partialStart?: string };

/**
 * Reads versioned VCS room totals. The caller must authorize the Operations
 * owner before supplying server-only credentials. Preview never contacts VCS.
 */
export async function getBattleRoomCounts({
  preview,
  production,
  origin,
  token,
}: {
  preview: boolean;
  production: boolean;
  origin?: string;
  token?: string;
}): Promise<BattleRoomCountSnapshot> {
  if (preview) return { state: "preview" };
  if (!origin || !token || token.trim().length < 32) return { state: "unconfigured" };

  let url: URL;
  try {
    url = new URL(origin);
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash
      || (url.protocol !== "https:" && (production || url.protocol !== "http:" || url.hostname !== "127.0.0.1"))) {
      return { state: "unconfigured" };
    }
  } catch {
    return { state: "unconfigured" };
  }
  try {
    const response = await fetch(new URL("/api/service/operations/v1/battle-room-counts", url), {
      headers: { Authorization: `Bearer ${token.trim()}` },
      cache: "no-store",
      // Workers reject redirect "error". Never forward the scoped token to a redirect.
      redirect: "manual",
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok || response.redirected) return { state: "unavailable" };
    const decoded = roomCountsResponse.safeParse(await response.json());
    if (!decoded.success || decoded.data.environment !== (production ? "production" : "test")) {
      return { state: "unavailable" };
    }
    const { coverageStart, from, to, counts, partialStart } = decoded.data;
    return counts === null
      ? { state: "collecting", coverageStart }
      : { state: "ready", from, to, ...counts, ...(partialStart ? { partialStart } : {}) };
  } catch {
    return { state: "unavailable" };
  }
}
