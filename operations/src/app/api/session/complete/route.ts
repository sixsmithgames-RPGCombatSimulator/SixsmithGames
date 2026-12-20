import { auth, clerkClient } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { requireClerkOperationsUser } from "@/lib/auth/authorized-user";
import { browserCookie, cookieOptions, intentCookie, readSignInIntent, sevenDays, signBrowserSession } from "@/lib/browser-session";

/** Applies the recorded browser choice after a fresh and authorized Clerk sign-in. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const failed = () => {
    const response = NextResponse.redirect(new URL("/sign-in", url), 303);
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set(intentCookie, "", { ...cookieOptions, maxAge: 0 });
    return response;
  };
  const intent = await readSignInIntent();
  if (!intent) return failed();

  const { sessionId, userId, actor } = await auth();
  if (!sessionId || !userId || actor) return failed();
  const viewer = await requireClerkOperationsUser();
  if (viewer.isPreview) return failed();

  const clerk = await clerkClient();
  const session = await clerk.sessions.getSession(sessionId).catch(() => null);
  if (!session) return failed();
  if (session.status !== "active" || session.userId !== userId || session.createdAt < intent.startedAt) {
    return failed();
  }

  const expiresAt = Math.min(session.expireAt, session.createdAt + sevenDays * 1000);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return failed();

  const response = NextResponse.redirect(new URL("/dashboard", url), 303);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(intentCookie, "", { ...cookieOptions, maxAge: 0 });
  response.cookies.set(browserCookie, await signBrowserSession(sessionId), {
    ...cookieOptions,
    ...(intent.remember ? { expires: new Date(expiresAt) } : {}),
  });
  return response;
}
