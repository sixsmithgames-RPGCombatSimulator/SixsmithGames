import "server-only";
import { cookies } from "next/headers";

const production = process.env.NODE_ENV === "production";
const prefix = production ? "__Host-" : "";
export const browserCookie = `${prefix}ops-browser`;
export const intentCookie = `${prefix}ops-sign-in`;
export const cookieOptions = { httpOnly: true, secure: production, sameSite: "lax", path: "/" } as const;
export const intentLifetime = 30 * 60;
export const sevenDays = 7 * 24 * 60 * 60;
const encoder = new TextEncoder();

async function sessionKey() {
  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) throw new Error("Clerk authentication is required for Operations sign-in.");
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

function message(scope: "intent" | "browser", value: string) {
  return encoder.encode(`sixsmith-games-operations/v1/${scope}/${value}`);
}

async function sign(scope: "intent" | "browser", value: string) {
  const signature = await crypto.subtle.sign("HMAC", await sessionKey(), message(scope, value));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function verify(scope: "intent" | "browser", value: string, signature: string) {
  if (!/^[0-9a-f]{64}$/.test(signature)) return false;
  const bytes = Uint8Array.from(signature.match(/../g) ?? [], (pair) => parseInt(pair, 16));
  return crypto.subtle.verify("HMAC", await sessionKey(), bytes, message(scope, value));
}

/** Records the lifetime selected before Clerk authentication begins. */
export async function createSignInIntent(remember: boolean) {
  const value = `${Date.now()}.${remember ? "remember" : "browser"}`;
  return `${value}.${await sign("intent", value)}`;
}

/** Returns the choice only while the signed, host-local sign-in attempt is current. */
export async function readSignInIntent() {
  const value = (await cookies()).get(intentCookie)?.value;
  const match = value?.match(/^(\d{13})\.(remember|browser)\.([0-9a-f]{64})$/);
  if (!match) return null;
  const [, stamp, choice, signature] = match;
  const startedAt = Number(stamp);
  const age = Date.now() - startedAt;
  if (age < 0 || age >= intentLifetime * 1000 || !(await verify("intent", `${stamp}.${choice}`, signature))) {
    return null;
  }
  return { startedAt, remember: choice === "remember" };
}

/** Binds the application cookie to the exact Clerk session already verified by the server. */
export async function signBrowserSession(sessionId: string) {
  return sign("browser", sessionId);
}

/** A cookie from another device's sign-in or a prior Clerk session cannot grant access. */
export async function hasBrowserSession(sessionId: string) {
  const signature = (await cookies()).get(browserCookie)?.value;
  return signature ? verify("browser", sessionId, signature) : false;
}
