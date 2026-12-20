"use client";

import { useClerk } from "@clerk/nextjs";
import { useState } from "react";
import styles from "./remember-sign-in.module.css";

/** Ends the current Clerk session before the user starts a new browser sign-in. */
export function RestartSignIn({ sessionId }: { sessionId: string }) {
  const { signOut } = useClerk();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function restart() {
    setBusy(true);
    setFailed(false);
    try {
      await signOut({ sessionId, redirectUrl: "/sign-in" });
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div className={styles.panel}>
      <p>Sign in again to start a new Operations session on this browser.</p>
      <button className={styles.button} type="button" disabled={busy} onClick={restart}>
        {busy ? "Restarting sign-in…" : "Sign in again"}
      </button>
      {failed && <p role="alert">Couldn’t restart sign-in. Try again.</p>}
    </div>
  );
}
