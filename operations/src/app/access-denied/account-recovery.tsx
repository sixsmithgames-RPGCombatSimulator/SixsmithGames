"use client";

import Link from "next/link";
import { useClerk, useSession } from "@clerk/nextjs";
import { useState } from "react";

/**
 * Purpose: Let a denied user return to sign-in without reusing their session.
 * Parameters: None. Clerk provides the active browser session.
 * Returns: A sign-out button or a direct link once signed out.
 * Side effects: Only a click ends the active session and opens sign-in.
 */
export function AccountRecovery() {
  const { signOut } = useClerk();
  const { isLoaded, session } = useSession();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  if (pending) return <p role="status">Signing out…</p>;
  if (!isLoaded) return <p role="status">Checking your session…</p>;
  if (!session) {
    return (
      <Link
        className="button button-primary"
        href="/sign-in"
        prefetch={false}
        replace
      >
        Return to sign in
      </Link>
    );
  }

  const email = session.user.primaryEmailAddress?.emailAddress;
  const sessionId = session.id;

  async function switchAccount() {
    setPending(true);
    setFailed(false);
    try {
      await signOut({ sessionId, redirectUrl: "/sign-in" });
    } catch {
      setPending(false);
      setFailed(true);
    }
  }

  return (
    <>
      {email && (
        <p>
          Signed in as <strong>{email}</strong>
        </p>
      )}
      {failed && <p role="alert">Sign-out failed. Please try again.</p>}
      <button
        className="button button-primary"
        type="button"
        onClick={switchAccount}
      >
        Sign out and switch accounts
      </button>
    </>
  );
}
