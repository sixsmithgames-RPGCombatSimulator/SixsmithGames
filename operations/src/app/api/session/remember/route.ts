import { auth, clerkClient } from "@clerk/nextjs/server";
import { requireAuthorizedOperationsUser } from "@/lib/auth/authorized-user";

const minute = 60_000;
const rememberedLifetime = 30 * 24 * 60 * minute;

/** Extends only a fresh, authorized Clerk session from a same-origin Operations request. */
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return new Response(null, { status: 403 });
  }

  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) return new Response(null, { status: 503 });

  const user = await requireAuthorizedOperationsUser();
  if (user.isPreview) return new Response(null, { status: 403 });

  const { sessionId, userId, actor } = await auth();
  if (!sessionId || !userId || actor) return new Response(null, { status: 403 });

  try {
    const client = await clerkClient();
    const session = await client.sessions.getSession(sessionId);
    const age = Date.now() - session.createdAt;
    // Anchor expiry to session creation, so repeated requests cannot roll it forward.
    if (session.userId !== userId || session.status !== "active" || age < 0 || age > 30 * minute) {
      return new Response(null, { status: 409 });
    }

    const expiry = session.createdAt + rememberedLifetime;
    if (session.expireAt >= expiry) return new Response(null, { status: 204 });

    // Clerk REST supports per-session expiry even on SDK versions without updateSession.
    const response = await fetch(`https://api.clerk.com/v1/sessions/${encodeURIComponent(sessionId)}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Clerk-API-Version": "2026-08-20",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ expire_at: new Date(expiry).toISOString() }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });

    return new Response(null, { status: response.ok ? 204 : 502 });
  } catch {
    return new Response(null, { status: 502 });
  }
}
