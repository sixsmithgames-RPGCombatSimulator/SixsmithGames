"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./remember-sign-in.module.css";

const preferenceKey = "operations.remember-sign-in";
const preferenceLifetime = 30 * 60 * 1000;

function readPreference() {
  const expiry = Number(sessionStorage.getItem(preferenceKey));
  return expiry > Date.now();
}

/** Keeps the opt-in in the current tab while Clerk completes sign-in and verification. */
export function RememberSignInChoice() {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (input.current) input.current.checked = readPreference();
  }, []);

  return (
    <label className={styles.choice}>
      <input
        type="checkbox"
        ref={input}
        aria-describedby="remember-sign-in-help"
        onChange={(event) => {
          if (event.currentTarget.checked) {
            sessionStorage.setItem(preferenceKey, String(Date.now() + preferenceLifetime));
          } else {
            sessionStorage.removeItem(preferenceKey);
          }
        }}
      />
      <span>
        <strong>Keep me signed in</strong>
        <small id="remember-sign-in-help">Up to 30 days. Use on a private device.</small>
      </span>
    </label>
  );
}

/** Applies the opt-in once after the workspace has authorized the signed-in user. */
export function RememberSignInResult() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    const optedIn = readPreference();
    sessionStorage.removeItem(preferenceKey);
    if (!optedIn) return;

    fetch("/api/session/remember", { method: "POST", redirect: "error" })
      .then((response) => {
        setMessage(
          response.ok
            ? "This sign-in is set to last up to 30 days."
            : "The longer sign-in could not be enabled. Your usual session expiry still applies.",
        );
      })
      .catch(() => {
        setMessage("The longer sign-in could not be confirmed. You can continue to the workspace.");
      });
  }, []);

  return <div className={styles.result} role="status">{message}</div>;
}
