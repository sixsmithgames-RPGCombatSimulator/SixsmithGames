import type { Metadata } from "next";
import Image from "next/image";
import { SignIn } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { hasBrowserSession, readSignInIntent } from "@/lib/browser-session";
import { RememberSignInChoice } from "@/components/auth/remember-sign-in";
import { RestartSignIn } from "@/components/auth/restart-sign-in";
import { redirect } from "next/navigation";
import { getOperationsRuntimeConfig } from "@/lib/runtime-config";

export const metadata: Metadata = {
  title: "Sign in",
};

/**
 * Purpose: Renders Clerk sign-in only when connected authentication is configured.
 * Parameters: None; the catch-all route segment is handled by Clerk.
 * Returns: The branded Clerk sign-in page in connected mode.
 * Side effects: Redirects local preview requests directly to the dashboard.
 */
export default async function SignInPage() {
  const config = getOperationsRuntimeConfig();

  if (config.mode === "preview") {
    redirect("/dashboard");
  }

  const { sessionId } = await auth();
  if (sessionId && (await hasBrowserSession(sessionId))) redirect("/dashboard");
  const intent = await readSignInIntent();
  if (sessionId && intent) redirect("/api/session/complete");

  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <Image alt="" height={64} priority src="/brand/sixsmith-games.png" width={64} />
        <span className="eyebrow">Private owner workspace</span>
        <h1>Sixsmith Games Operations</h1>
        <p>Customers, subscriptions, campaigns, products, approvals, and finances in one secure operating view.</p>
      </section>
      <section className="auth-form-panel">
        <div>
          {sessionId ? (
            <RestartSignIn sessionId={sessionId} />
          ) : !intent ? (
            <RememberSignInChoice />
          ) : (
            <SignIn
              fallbackRedirectUrl="/api/session/complete"
              forceRedirectUrl="/api/session/complete"
              path="/sign-in"
              routing="path"
              signUpUrl={undefined}
            />
          )}
        </div>
      </section>
    </main>
  );
}
