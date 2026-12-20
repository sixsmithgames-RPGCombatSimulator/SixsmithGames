import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { cookieOptions, createSignInIntent, intentCookie, intentLifetime } from "@/lib/browser-session";

/** Records the lifetime on the originating browser before starting a new Clerk sign-in. */
export async function POST(request: Request) {
  const url = new URL(request.url);
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });

  const { sessionId } = await auth();
  if (sessionId) return NextResponse.redirect(new URL("/sign-in", url), 303);

  const form = await request.formData();
  const intent = await createSignInIntent(form.get("remember") === "yes");
  const response = NextResponse.redirect(new URL("/sign-in", url), 303);
  response.cookies.set(intentCookie, intent, { ...cookieOptions, maxAge: intentLifetime });
  return response;
}
